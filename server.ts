import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import nodemailer from 'nodemailer';
import { evaluateApplication } from './services/geminiService.ts';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });
dotenv.config();
dotenv.config({ path: path.join(process.cwd(), 'backend', '.env') });

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const isValidEmail = (email: string): boolean => {
    const trimmed = (email || '').trim();
    if (!trimmed || trimmed.includes(' ')) return false;
    const atIdx = trimmed.indexOf('@');
    if (atIdx < 1) return false;
    if (trimmed.slice(atIdx + 1).length < 3) return false;
    return EMAIL_REGEX.test(trimmed);
};

const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'root',
    database: process.env.DB_NAME || 'rentpath',
    waitForConnections: true,
    connectionLimit: 10
});

const mailTransport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.ethereal.email',
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth: {
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || '',
    },
});

const sendNotificationEmail = async (to: string, subject: string, html: string) => {
    if (!process.env.SMTP_USER) {
        console.log(`[Email] SMTP not configured — skipping: "${subject}" to ${to}`);
        return;
    }
    try {
        await mailTransport.sendMail({
            from: process.env.SMTP_FROM || '"RentPath" <noreply@rentpath.app>',
            to,
            subject,
            html,
        });
        console.log(`[Email] Sent "${subject}" to ${to}`);
    } catch (err) {
        console.error('[Email] Failed to send:', err);
    }
};

const notifyTenantStatusChange = (email: string, fullName: string, status: string, propertyAddress: string) => {
    const color = status === 'Approved' ? '#10b981' : status === 'Rejected' ? '#ef4444' : '#f59e0b';
    sendNotificationEmail(email, `RentPath — Your Application Status: ${status}`,
        `<div style="font-family:sans-serif;max-width:500px;margin:auto;padding:24px">
            <h2 style="color:#0f172a">Application Update</h2>
            <p>Hi <strong>${fullName}</strong>,</p>
            <p>Your application for <strong>${propertyAddress}</strong> has been updated to:</p>
            <p style="display:inline-block;padding:8px 20px;background:${color};color:#fff;border-radius:8px;font-weight:bold;font-size:14px">${status.toUpperCase()}</p>
            <p style="color:#64748b;margin-top:16px">Log in to RentPath for details.</p>
            <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0"/>
            <p style="font-size:11px;color:#94a3b8">RentPath Tenant Portal</p>
        </div>`
    );
};

const notifyLandlordNewApplication = (landlordEmail: string, applicantName: string, propertyAddress: string) => {
    sendNotificationEmail(landlordEmail, `RentPath — New Application from ${applicantName}`,
        `<div style="font-family:sans-serif;max-width:500px;margin:auto;padding:24px">
            <h2 style="color:#0f172a">New Application Received</h2>
            <p>A new application has been submitted for <strong>${propertyAddress}</strong> by <strong>${applicantName}</strong>.</p>
            <p>Log in to your Landlord Dashboard to review.</p>
            <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0"/>
            <p style="font-size:11px;color:#94a3b8">RentPath Landlord Portal</p>
        </div>`
    );
};

const formatApplication = (row: any) => ({
    id: row.app_id,
    referenceId: row.reference_id || '',
    propertyId: String(row.property_id),
    landlordId: row.landlord_id ? String(row.landlord_id) : '',
    fullName: row.full_name,
    email: row.email || '',
    phone: row.phone || '',
    income: Number(row.income) || 0,
    employer: row.employer || '',
    jobTitle: row.job_title || '',
    ssnStatus: row.ssn_status || 'Pending',
    rentalHistory: {
        address: row.rental_address || 'Not provided',
        duration: row.rental_duration || 'Not provided',
        monthlyPayment: row.rental_payment || 'Not provided',
    },
    documents: (() => { try { return JSON.parse(row.documents || '[]'); } catch { return []; } })(),
    unitNumbers: (() => { try { return JSON.parse(row.unit_numbers || '[]'); } catch { return []; } })(),
    status: row.status || 'Pending',
    submittedAt: row.submitted_at ? new Date(row.submitted_at).toISOString() : new Date().toISOString(),
    formData: (() => { try { if (!row.form_data) return null; if (typeof row.form_data === 'object') return row.form_data; return JSON.parse(row.form_data); } catch { return null; } })(),
    aiRiskScore: row.ai_risk_score != null && row.ai_risk_score !== '' ? Number(row.ai_risk_score) : null,
    aiVerdict: row.ai_verdict ?? null,
    aiAnalysisSummary: row.ai_analysis_summary ?? null,
    aiFlags: (() => {
        if (row.ai_flags == null || row.ai_flags === '') return null;
        if (Array.isArray(row.ai_flags)) return row.ai_flags;
        if (typeof row.ai_flags === 'object') return row.ai_flags;
        if (typeof row.ai_flags === 'string') {
            try {
                return JSON.parse(row.ai_flags);
            } catch {
                return null;
            }
        }
        return null;
    })(),
    aiAddressVerification: (() => {
        const raw = row.ai_address_verification;
        if (raw == null || raw === '') return null;
        if (typeof raw === 'object') return raw;
        if (typeof raw === 'string') {
            try {
                return JSON.parse(raw);
            } catch {
                return null;
            }
        }
        return null;
    })(),
});

const generateReferenceId = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let ref = 'APP-';
    for (let i = 0; i < 8; i++) ref += chars[Math.floor(Math.random() * chars.length)];
    return ref;
};

console.log('[Server] Starting initialization...');

const parseAmenities = (amenities: unknown): string[] => {
    if (Array.isArray(amenities)) return amenities.map((a) => String(a)).filter(Boolean);
    if (typeof amenities === 'string') return amenities.split(',').map((a) => a.trim()).filter(Boolean);
    return [];
};

const toDbListingStyle = (style: string | undefined) => {
    switch ((style || '').toLowerCase()) {
        case 'luxury':
            return 'URBAN_PENTHOUSE';
        case 'industrial':
            return 'INDUSTRIAL_LOFT';
        case 'standard':
        case 'cozy':
            return 'COZY_TOWNHOUSE';
        case 'modern':
        default:
            return 'MODERN_MINIMALIST';
    }
};

const fromDbListingStyle = (style: string | undefined) => {
    switch (style) {
        case 'URBAN_PENTHOUSE':
            return 'luxury';
        case 'INDUSTRIAL_LOFT':
            return 'industrial';
        case 'COZY_TOWNHOUSE':
            return 'standard';
        case 'MODERN_MINIMALIST':
        default:
            return 'modern';
    }
};

const defaultImageForStyle = (style: string | undefined) => {
    switch (style) {
        case 'URBAN_PENTHOUSE':
            return 'penthouse-interior';
        case 'INDUSTRIAL_LOFT':
            return 'industrial-loft';
        case 'COZY_TOWNHOUSE':
            return 'townhouse-exterior';
        case 'MODERN_MINIMALIST':
        default:
            return 'modern-living-room';
    }
};

const toRentNumber = (value: unknown): number => {
    if (typeof value === 'number') return value;
    return Number(String(value || '').replace(/[^\d.]/g, '')) || 0;
};

const toRentDisplay = (value: number) => `$${Number(value || 0).toLocaleString()}`;

const fetchUnits = async (propertyId: number) => {
    const [unitRows] = await db.query(
        `SELECT unit_id, unit_number, floor_number, bedrooms, bathrooms, area_sqft, monthly_rent, available
         FROM units
         WHERE property_id = ?
         ORDER BY unit_id ASC`,
        [propertyId]
    );
    return (unitRows as any[]).map((u) => ({
        unit_id: u.unit_id,
        unit_number: u.unit_number,
        floor_number: u.floor_number ?? 1,
        bedrooms: u.bedrooms ?? 1,
        bathrooms: u.bathrooms ?? 1,
        area_sqft: u.area_sqft ?? 500,
        monthly_rent: Number(u.monthly_rent || 0),
        available: !!u.available
    }));
};

const formatProperty = async (row: any) => ({
    id: String(row.property_id),
    property_id: row.property_id,
    landlordId: row.landlord_id ? String(row.landlord_id) : '',
    landlord_id: row.landlord_id,
    // `property_name` is stored independently from `full_address`.
    // No runtime fallback from address so name edits never affect the address.
    propertyName: row.property_name || '',
    address: row.full_address,
    mapLocation: row.google_maps_query || row.full_address,
    monthlyRent: toRentDisplay(Number(row.monthly_rent || 0)),
    code: row.access_code,
    moveInDate: row.move_in_date ? String(row.move_in_date).slice(0, 10) : 'Immediate',
    amenities: parseAmenities(row.amenities),
    landlordGreeting: row.welcome_message || 'Welcome to your potential new home.',
    listingStyle: fromDbListingStyle(row.listing_style),
    propertyImage: row.property_image || defaultImageForStyle(row.listing_style),
    units: await fetchUnits(Number(row.property_id)),
    status: row.property_status === 'archived' ? 'Archived' : row.property_status === 'rented' ? 'Rented' : row.available ? 'Active' : 'Inactive',
    applicationCount: 0,
    lastActivity: row.created_at ? String(row.created_at).slice(0, 10) : 'Just now'
});

export async function createApp() {
    try {
        console.log('[Server] Setting up Express...');
        const app = express();
        app.use(cors());
        app.use(express.json({ limit: '50mb' }));
        app.use(express.urlencoded({ limit: '50mb', extended: true }));

        await db.query('SELECT 1');

        console.log('[Server] Registering API routes...');
        
        app.get('/api/properties', async (_req, res) => {
            try {
                const [rows] = await db.query(
                    `SELECT property_id, landlord_id, full_address, property_name, google_maps_query, monthly_rent, access_code, move_in_date,
                            amenities, welcome_message, listing_style, property_image, available, created_at
                     FROM properties
                     ORDER BY property_id DESC`
                );
                const properties = await Promise.all((rows as any[]).map((r) => formatProperty(r)));
                res.json(properties);
            } catch (error) {
                console.error('[Server] Error fetching properties:', error);
                res.status(500).json({ success: false, message: 'Failed to fetch properties.' });
            }
        });

        app.get('/api/applications', async (req, res) => {
            try {
                const propertyId = String(req.query.propertyId || '').trim();
                const landlordId = String(req.query.landlordId || '').trim();
                const status = String(req.query.status || '').trim();

                let sql = 'SELECT * FROM applications WHERE 1=1';
                const params: any[] = [];
                if (propertyId) { sql += ' AND property_id = ?'; params.push(Number(propertyId)); }
                if (landlordId) { sql += ' AND landlord_id = ?'; params.push(Number(landlordId)); }
                if (status) { sql += ' AND status = ?'; params.push(status); }
                sql += ' ORDER BY submitted_at DESC';

                const [rows] = await db.query(sql, params);
                res.json((rows as any[]).map(formatApplication));
            } catch (error: any) {
                console.error('[Server] Error fetching applications:', error);
                res.status(500).json({ success: false, message: 'Failed to fetch applications.' });
            }
        });

        app.post('/api/applications', async (req, res) => {
            try {
                const application = req.body || {};
                const propertyId = String(application.propertyId || '').trim();
                if (!propertyId) {
                    return res.status(400).json({ success: false, message: 'propertyId is required.' });
                }

                const email = (application.email || '').trim();
                if (!email) {
                    return res.status(400).json({ success: false, message: 'Email is required.' });
                }
                if (!isValidEmail(email)) {
                    return res.status(400).json({ success: false, message: 'Invalid email format. Please provide a valid email address (e.g. user@domain.com).' });
                }

                const [propertyRows] = await db.query(
                    'SELECT property_id, landlord_id FROM properties WHERE property_id = ? LIMIT 1',
                    [Number(propertyId)]
                );
                if ((propertyRows as any[]).length === 0) {
                    return res.status(404).json({ success: false, message: 'Property not found for application.' });
                }
                const resolvedLandlordId = (propertyRows as any[])[0]?.landlord_id || null;
                const appId = application.id || `app_${Math.random().toString(36).substr(2, 9)}`;
                const referenceId = generateReferenceId();
                const rentalHistory = application.rentalHistory || {};

                // Unit availability conflict check
                const requestedUnits: string[] = application.unitNumbers || [];
                if (requestedUnits.length > 0) {
                    const [unitRows] = await db.query(
                        'SELECT unit_number, available FROM units WHERE property_id = ?',
                        [Number(propertyId)]
                    );
                    const unavailable = (unitRows as any[])
                        .filter((u: any) => requestedUnits.includes(u.unit_number) && !u.available)
                        .map((u: any) => u.unit_number);
                    if (unavailable.length > 0) {
                        return res.status(409).json({
                            success: false,
                            message: `Unit(s) ${unavailable.join(', ')} are no longer available. Please select different units.`,
                        });
                    }
                }

                await db.query(
                    `INSERT INTO applications
                     (app_id, reference_id, property_id, landlord_id, full_name, email, phone, income, employer, job_title,
                      ssn_status, rental_address, rental_duration, rental_payment, documents, unit_numbers, status, form_data)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        appId,
                        referenceId,
                        Number(propertyId),
                        resolvedLandlordId,
                        application.fullName || '',
                        application.email || '',
                        application.phone || '',
                        Number(application.income) || 0,
                        application.employer || '',
                        application.jobTitle || '',
                        application.ssnStatus || 'Pending',
                        rentalHistory.address || '',
                        rentalHistory.duration || '',
                        rentalHistory.monthlyPayment || '',
                        JSON.stringify(application.documents || []),
                        JSON.stringify(application.unitNumbers || []),
                        'Pending',
                        application.formData ? JSON.stringify(application.formData) : null,
                    ]
                );

                const [inserted] = await db.query('SELECT * FROM applications WHERE app_id = ? LIMIT 1', [appId]);
                let saved = formatApplication((inserted as any[])[0]);

                try {
                    const aiResult = await evaluateApplication(application.formData, application.documents);
                    const av = aiResult.address_verification;
                    const flagsForDb = [...(aiResult.flags || [])];

                    // Income-to-rent rule: require ~3x–4x coverage
                    let adjustedScore = aiResult.score;
                    let adjustedReasoning = aiResult.reasoning || '';
                    try {
                        const [propRowsForAi] = await db.query(
                            'SELECT monthly_rent FROM properties WHERE property_id = ? LIMIT 1',
                            [Number(propertyId)]
                        );
                        const monthlyRent = Number((propRowsForAi as any[])[0]?.monthly_rent || 0);
                        const incomeMonthly = Number(application.income) || 0;
                        if (monthlyRent > 0 && incomeMonthly > 0) {
                            const incomeToRent = incomeMonthly / monthlyRent;
                            const flagLow = 'income_below_3x_rent';
                            const flagBorderline = 'income_between_3x_and_4x_rent';
                            if (incomeToRent < 3) {
                                if (!flagsForDb.some((f) => String(f) === flagLow)) {
                                    flagsForDb.push(flagLow);
                                }
                                adjustedScore = Math.min(adjustedScore, 40);
                                const note = `Income-to-rent ratio is ${incomeToRent.toFixed(
                                    1
                                )}x, below the recommended 3x rent threshold.`;
                                adjustedReasoning = adjustedReasoning
                                    ? `${adjustedReasoning}\n\n[Income coverage] ${note}`
                                    : `[Income coverage] ${note}`;
                            } else if (incomeToRent < 4) {
                                if (!flagsForDb.some((f) => String(f) === flagBorderline)) {
                                    flagsForDb.push(flagBorderline);
                                }
                                adjustedScore = Math.min(adjustedScore, 65);
                                const note = `Income-to-rent ratio is ${incomeToRent.toFixed(
                                    1
                                )}x, between 3x and 4x guideline.`;
                                adjustedReasoning = adjustedReasoning
                                    ? `${adjustedReasoning}\n\n[Income coverage] ${note}`
                                    : `[Income coverage] ${note}`;
                            } else {
                                const note = `Income-to-rent ratio is ${incomeToRent.toFixed(
                                    1
                                )}x, meeting or exceeding the 3x–4x guideline.`;
                                adjustedReasoning = adjustedReasoning
                                    ? `${adjustedReasoning}\n\n[Income coverage] ${note}`
                                    : `[Income coverage] ${note}`;
                            }
                        }
                    } catch (ratioErr) {
                        console.warn('[AI Underwriting] Income/rent ratio check failed:', ratioErr);
                    }

                    const addressHighRisk = !av.is_real_residential || !av.match_with_documents;
                    if (addressHighRisk && !flagsForDb.some((f) => /high\s*risk/i.test(String(f)))) {
                        flagsForDb.push('High Risk');
                    }
                    await db.query(
                        `UPDATE applications SET ai_risk_score = ?, ai_verdict = ?, ai_analysis_summary = ?, ai_flags = ?, ai_address_verification = ? WHERE app_id = ?`,
                        [
                            adjustedScore,
                            aiResult.verdict,
                            adjustedReasoning,
                            JSON.stringify(flagsForDb),
                            JSON.stringify(av),
                            appId,
                        ]
                    );
                    if (adjustedScore > 70) {
                        await db.query(`UPDATE applications SET status = 'Review' WHERE app_id = ? AND status = 'Pending'`, [appId]);
                    }
                    const noteBody =
                        `[AI Underwriting] ${aiResult.reasoning}\n\n` +
                        `[Address verification] Residential property: ${av.is_real_residential}; Matches documents: ${av.match_with_documents}. ${av.details}`.slice(
                            0,
                            65000
                        );
                    await db.query(
                        'INSERT INTO application_notes (app_id, landlord_id, note_text) VALUES (?, ?, ?)',
                        [appId, resolvedLandlordId, noteBody]
                    );
                    const [afterAi] = await db.query('SELECT * FROM applications WHERE app_id = ? LIMIT 1', [appId]);
                    saved = formatApplication((afterAi as any[])[0]);
                } catch (aiErr: any) {
                    console.error('[AI Underwriting] Failed for app_id=', appId, aiErr?.message || aiErr);
                }

                // Notify landlord about new application
                if (resolvedLandlordId) {
                    try {
                        const [landlordRows] = await db.query('SELECT email FROM landlords WHERE id = ? LIMIT 1', [resolvedLandlordId]);
                        const landlordEmail = (landlordRows as any[])[0]?.email;
                        const [propRows] = await db.query('SELECT full_address FROM properties WHERE property_id = ? LIMIT 1', [Number(propertyId)]);
                        const propAddr = (propRows as any[])[0]?.full_address || 'a property';
                        if (landlordEmail) notifyLandlordNewApplication(landlordEmail, application.fullName || 'A tenant', propAddr);
                    } catch (e) { console.warn('[Email] Could not notify landlord:', e); }
                }

                res.status(201).json({ success: true, message: 'Application submitted.', referenceId, application: saved });
            } catch (error: any) {
                console.error('[Server] Error creating application:', error);
                res.status(500).json({
                    success: false,
                    message: 'Failed to submit application.',
                    detail: error?.sqlMessage || error?.message || String(error),
                });
            }
        });

        app.put('/api/applications/:id', async (req, res) => {
            try {
                const appId = req.params.id;
                const { status } = req.body;
                if (!status) {
                    return res.status(400).json({ success: false, message: 'status is required.' });
                }

                const [existing] = await db.query('SELECT * FROM applications WHERE app_id = ? LIMIT 1', [appId]);
                if ((existing as any[]).length === 0) {
                    return res.status(404).json({ success: false, message: 'Application not found' });
                }

                await db.query('UPDATE applications SET status = ? WHERE app_id = ?', [status, appId]);
                const [updated] = await db.query('SELECT * FROM applications WHERE app_id = ? LIMIT 1', [appId]);
                const updatedApp = (updated as any[])[0];

                // Notify tenant about status change
                if (updatedApp.email) {
                    try {
                        const [propRows] = await db.query('SELECT full_address FROM properties WHERE property_id = ? LIMIT 1', [updatedApp.property_id]);
                        const propAddr = (propRows as any[])[0]?.full_address || 'your property';
                        notifyTenantStatusChange(updatedApp.email, updatedApp.full_name || 'Applicant', status, propAddr);
                    } catch (e) { console.warn('[Email] Could not notify tenant:', e); }
                }

                res.json({ success: true, message: `Application ${status.toLowerCase()} successfully.`, application: formatApplication(updatedApp) });
            } catch (error: any) {
                console.error('[Server] Error updating application:', error);
                res.status(500).json({ success: false, message: 'Failed to update application.' });
            }
        });

        app.delete('/api/applications/:id', async (req, res) => {
            try {
                const appId = req.params.id;
                const [result] = await db.query('DELETE FROM applications WHERE app_id = ?', [appId]);
                if ((result as any).affectedRows === 0) {
                    return res.status(404).json({ success: false, message: 'Application not found.' });
                }
                res.json({ success: true, message: 'Application deleted.' });
            } catch (error: any) {
                console.error('[Server] Error deleting application:', error);
                res.status(500).json({ success: false, message: 'Failed to delete application.' });
            }
        });

        app.get('/api/applications/approved-for-property/:propertyId', async (req, res) => {
            try {
                const propertyId = Number(req.params.propertyId);
                const [rows] = await db.query(
                    'SELECT * FROM applications WHERE property_id = ? AND status = ? LIMIT 1',
                    [propertyId, 'Approved']
                );
                if ((rows as any[]).length > 0) {
                    res.json({ hasApproved: true, application: formatApplication((rows as any[])[0]) });
                } else {
                    res.json({ hasApproved: false });
                }
            } catch (error: any) {
                console.error('[Server] Error checking approved application:', error);
                res.status(500).json({ success: false, message: 'Failed to check.' });
            }
        });

        app.post('/api/properties', async (req, res) => {
            try {
                const property = req.body || {};
                console.log('[Server][POST /api/properties] payload:', {
                    propertyName: property.propertyName,
                    address: property.address,
                    mapLocation: property.mapLocation,
                    monthlyRent: property.monthlyRent,
                    code: property.code,
                    moveInDate: property.moveInDate,
                    amenities: Array.isArray(property.amenities) ? property.amenities : property.amenities,
                    listingStyle: property.listingStyle,
                    unitsCount: Array.isArray(property.units) ? property.units.length : null,
                });
                const code = String(property.code || '').trim().toUpperCase();
                const [dupRows] = await db.query(
                    'SELECT property_id FROM properties WHERE access_code = ? LIMIT 1',
                    [code]
                );
                if ((dupRows as any[]).length > 0) {
                    return res.status(400).json({ success: false, message: `Access code "${code}" is already in use.` });
                }

                const [insertResult] = await db.query(
                    `INSERT INTO properties
                    (landlord_id, full_address, property_name, google_maps_query, monthly_rent, access_code, move_in_date, amenities, welcome_message, listing_style, property_image, available)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        Number(property.landlordId || 1),
                        property.address,
                        property.propertyName || null,
                        property.mapLocation || property.address,
                        toRentNumber(property.monthlyRent),
                        code,
                        property.moveInDate && property.moveInDate !== 'Immediate' ? property.moveInDate : null,
                        parseAmenities(property.amenities).join(', '),
                        property.landlordGreeting || 'Welcome to your potential new home.',
                        toDbListingStyle(property.listingStyle),
                        property.propertyImage || defaultImageForStyle(toDbListingStyle(property.listingStyle)),
                        1
                    ]
                );
                console.log('[Server][POST] inserted property_id:', (insertResult as any)?.insertId);

                const propertyId = (insertResult as any).insertId;
                const units = Array.isArray(property.units) ? property.units : [];
                for (const unit of units) {
                    await db.query(
                        `INSERT INTO units
                        (property_id, unit_number, floor_number, bedrooms, bathrooms, area_sqft, monthly_rent, available)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            propertyId,
                            unit.unit_number || 'Unit',
                            Number(unit.floor_number || 1),
                            Number(unit.bedrooms || 1),
                            Number(unit.bathrooms || 1),
                            Number(unit.area_sqft || 500),
                            Number(unit.monthly_rent || 0),
                            unit.available === false ? 0 : 1
                        ]
                    );
                }

                const [rows] = await db.query('SELECT * FROM properties WHERE property_id = ? LIMIT 1', [propertyId]);
                const formatted = await formatProperty((rows as any[])[0]);
                res.status(201).json({ success: true, message: 'Property published.', property: formatted });
            } catch (error: any) {
                console.error('[Server] Error creating property:', error);
                if (error?.code === 'ER_DUP_ENTRY') {
                    return res.status(400).json({ success: false, message: 'Access code already exists.' });
                }
                return res.status(500).json({
                    success: false,
                    message: 'Failed to create property.',
                    detail: error?.sqlMessage || error?.message || String(error),
                });
            }
        });

        app.put('/api/properties/:id', async (req, res) => {
            try {
                const propertyId = Number(req.params.id);
                const updated = req.body || {};
                const code = String(updated.code || '').trim().toUpperCase();

                const [dupRows] = await db.query(
                    'SELECT property_id FROM properties WHERE access_code = ? AND property_id <> ? LIMIT 1',
                    [code, propertyId]
                );
                if ((dupRows as any[]).length > 0) {
                    return res.status(400).json({ success: false, message: `Access code "${code}" is already in use by another property.` });
                }

                await db.query(
                    `UPDATE properties
                     SET full_address = ?, property_name = ?, google_maps_query = ?, monthly_rent = ?, access_code = ?,
                         move_in_date = ?, amenities = ?, welcome_message = ?, listing_style = ?, property_image = ?, available = ?
                     WHERE property_id = ?`,
                    [
                        updated.address,
                        updated.propertyName || null,
                        updated.mapLocation || updated.address,
                        toRentNumber(updated.monthlyRent),
                        code,
                        updated.moveInDate && updated.moveInDate !== 'Immediate' ? updated.moveInDate : null,
                        parseAmenities(updated.amenities).join(', '),
                        updated.landlordGreeting || 'Welcome to your potential new home.',
                        toDbListingStyle(updated.listingStyle),
                        updated.propertyImage || defaultImageForStyle(toDbListingStyle(updated.listingStyle)),
                        updated.status === 'Inactive' ? 0 : 1,
                        propertyId
                    ]
                );

                // Debug: confirm MySQL updated `property_name` as expected.
                try {
                    const [checkRows] = await db.query(
                        'SELECT property_name, full_address FROM properties WHERE property_id = ? LIMIT 1',
                        [propertyId]
                    );
                    console.log('[Server][PUT] property update debug:', {
                        inputPropertyName: updated.propertyName,
                        inputAddress: updated.address,
                        dbPropertyName: (checkRows as any[])[0]?.property_name,
                        dbFullAddress: (checkRows as any[])[0]?.full_address,
                    });
                } catch (e) {
                    console.warn('[Server][PUT] Debug select failed:', e);
                }

                await db.query('DELETE FROM units WHERE property_id = ?', [propertyId]);
                const units = Array.isArray(updated.units) ? updated.units : [];
                for (const unit of units) {
                    await db.query(
                        `INSERT INTO units
                        (property_id, unit_number, floor_number, bedrooms, bathrooms, area_sqft, monthly_rent, available)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            propertyId,
                            unit.unit_number || 'Unit',
                            Number(unit.floor_number || 1),
                            Number(unit.bedrooms || 1),
                            Number(unit.bathrooms || 1),
                            Number(unit.area_sqft || 500),
                            Number(unit.monthly_rent || 0),
                            unit.available === false ? 0 : 1
                        ]
                    );
                }

                const [rows] = await db.query('SELECT * FROM properties WHERE property_id = ? LIMIT 1', [propertyId]);
                if ((rows as any[]).length === 0) {
                    return res.status(404).json({ success: false, message: 'Not found' });
                }
                const formatted = await formatProperty((rows as any[])[0]);
                res.json({ success: true, message: 'Property updated.', property: formatted });
            } catch (error) {
                console.error('[Server] Error updating property:', error);
                res.status(500).json({
                    success: false,
                    message: 'Failed to update property.',
                    detail: (error as any)?.sqlMessage || (error as any)?.message || String(error),
                });
            }
        });

        app.delete('/api/properties/:id', async (req, res) => {
            try {
                const propertyId = Number(req.params.id);
                const [result] = await db.query('DELETE FROM properties WHERE property_id = ?', [propertyId]);
                if ((result as any).affectedRows === 0) {
                    return res.status(404).json({ success: false, message: 'Not found' });
                }
                res.json({ success: true, message: 'Property deleted.' });
            } catch (error) {
                console.error('[Server] Error deleting property:', error);
                res.status(500).json({ success: false, message: 'Failed to delete property.' });
            }
        });

        app.get('/api/properties/code/:code', async (req, res) => {
            try {
                const { code } = req.params;
                const [rows] = await db.query(
                    'SELECT * FROM properties WHERE UPPER(access_code) = UPPER(?) LIMIT 1',
                    [code]
                );
                if ((rows as any[]).length === 0) {
                    return res.status(404).json({ success: false, message: 'Not found' });
                }
                const formatted = await formatProperty((rows as any[])[0]);
                res.json(formatted);
            } catch (error) {
                console.error('[Server] Error fetching property by code:', error);
                res.status(500).json({ success: false, message: 'Failed to fetch property.' });
            }
        });

        // === Tenant status tracker (no auth required) ===
        app.get('/api/applications/status/:referenceId', async (req, res) => {
            try {
                const refId = (req.params.referenceId || '').trim().toUpperCase();
                if (!refId) return res.status(400).json({ success: false, message: 'Reference ID is required.' });
                const [rows] = await db.query(
                    `SELECT a.app_id, a.reference_id, a.full_name, a.email, a.status, a.submitted_at,
                            p.full_address, p.monthly_rent
                     FROM applications a
                     LEFT JOIN properties p ON a.property_id = p.property_id
                     WHERE UPPER(a.reference_id) = ?
                     LIMIT 1`,
                    [refId]
                );
                if ((rows as any[]).length === 0) {
                    return res.status(404).json({ success: false, message: 'No application found with that reference ID.' });
                }
                const r = (rows as any[])[0];
                res.json({
                    success: true,
                    referenceId: r.reference_id,
                    fullName: r.full_name,
                    email: r.email,
                    status: r.status,
                    submittedAt: r.submitted_at ? new Date(r.submitted_at).toISOString() : null,
                    propertyAddress: r.full_address || 'N/A',
                    monthlyRent: r.monthly_rent ? `$${Number(r.monthly_rent).toLocaleString()}` : 'N/A',
                });
            } catch (error: any) {
                console.error('[Server] Error checking application status:', error);
                res.status(500).json({ success: false, message: 'Failed to look up status.' });
            }
        });

        // === Landlord notes on applications ===
        app.get('/api/applications/:id/notes', async (req, res) => {
            try {
                const appId = req.params.id;
                const [rows] = await db.query(
                    'SELECT * FROM application_notes WHERE app_id = ? ORDER BY created_at DESC',
                    [appId]
                );
                res.json(rows);
            } catch (error: any) {
                console.error('[Server] Error fetching notes:', error);
                res.status(500).json({ success: false, message: 'Failed to fetch notes.' });
            }
        });

        app.post('/api/applications/:id/notes', async (req, res) => {
            try {
                const appId = req.params.id;
                const { noteText, landlordId } = req.body || {};
                if (!noteText || !noteText.trim()) {
                    return res.status(400).json({ success: false, message: 'Note text is required.' });
                }
                await db.query(
                    'INSERT INTO application_notes (app_id, landlord_id, note_text) VALUES (?, ?, ?)',
                    [appId, landlordId || null, noteText.trim()]
                );
                const [rows] = await db.query(
                    'SELECT * FROM application_notes WHERE app_id = ? ORDER BY created_at DESC',
                    [appId]
                );
                res.status(201).json({ success: true, notes: rows });
            } catch (error: any) {
                console.error('[Server] Error saving note:', error);
                res.status(500).json({ success: false, message: 'Failed to save note.' });
            }
        });

        app.delete('/api/applications/:id/notes/:noteId', async (req, res) => {
            try {
                await db.query('DELETE FROM application_notes WHERE note_id = ? AND app_id = ?', [
                    Number(req.params.noteId), req.params.id
                ]);
                res.json({ success: true, message: 'Note deleted.' });
            } catch (error: any) {
                console.error('[Server] Error deleting note:', error);
                res.status(500).json({ success: false, message: 'Failed to delete note.' });
            }
        });

        // === Archive / unarchive property ===
        app.put('/api/properties/:id/archive', async (req, res) => {
            try {
                const propertyId = Number(req.params.id);
                const { property_status } = req.body || {};
                const validStatuses = ['active', 'archived', 'rented'];
                if (!validStatuses.includes(property_status)) {
                    return res.status(400).json({ success: false, message: `Status must be one of: ${validStatuses.join(', ')}` });
                }
                const available = property_status === 'active' ? 1 : 0;
                await db.query(
                    'UPDATE properties SET property_status = ?, available = ? WHERE property_id = ?',
                    [property_status, available, propertyId]
                );
                const [rows] = await db.query('SELECT * FROM properties WHERE property_id = ? LIMIT 1', [propertyId]);
                if ((rows as any[]).length === 0) return res.status(404).json({ success: false, message: 'Not found' });
                const formatted = await formatProperty((rows as any[])[0]);
                res.json({ success: true, message: `Property marked as ${property_status}.`, property: formatted });
            } catch (error: any) {
                console.error('[Server] Error archiving property:', error);
                res.status(500).json({ success: false, message: 'Failed to update property status.' });
            }
        });

        // === Bulk application status update ===
        app.put('/api/applications/bulk-status', async (req, res) => {
            try {
                const { appIds, status } = req.body || {};
                if (!Array.isArray(appIds) || appIds.length === 0) {
                    return res.status(400).json({ success: false, message: 'appIds array is required.' });
                }
                if (!status) return res.status(400).json({ success: false, message: 'status is required.' });
                const placeholders = appIds.map(() => '?').join(',');
                await db.query(`UPDATE applications SET status = ? WHERE app_id IN (${placeholders})`, [status, ...appIds]);
                res.json({ success: true, message: `${appIds.length} application(s) updated to ${status}.` });
            } catch (error: any) {
                console.error('[Server] Error bulk updating:', error);
                res.status(500).json({ success: false, message: 'Bulk update failed.' });
            }
        });

        const shouldServeFrontendWithApi =
            process.env.SERVE_FRONTEND_WITH_API === 'true' && process.env.NODE_ENV !== 'production';
        if (shouldServeFrontendWithApi) {
            console.log('[Server] Setting up Vite middleware...');
            const vite = await createViteServer({
                server: { middlewareMode: true },
                appType: 'spa',
            });
            app.use(vite.middlewares);
            console.log('[Server] Vite middleware integrated.');
        }

        return app;
    } catch (error) {
        console.error('[Server] Fatal error during startup:', error);
        throw error;
    }
}

export async function startServer() {
    const app = await createApp();
    const PORT = Number(process.env.PORT || 3000);
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`[Server] RentPath API running on http://0.0.0.0:${PORT}`);
    });
}

const entryFile = process.argv[1] ? path.resolve(process.argv[1]) : '';
const currentFile = path.resolve(fileURLToPath(import.meta.url));
if (entryFile && entryFile === currentFile) {
    startServer().catch((error) => {
        console.error('[Server] Failed to start server:', error);
        process.exit(1);
    });
}
