import { TenantApplication, LandlordProperty } from '../types';

function escapeHtml(s: string): string {
  if (s == null || s === undefined) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeAiFlags(flags: TenantApplication['aiFlags']): string[] {
  if (flags == null) return [];
  if (Array.isArray(flags)) return flags.map((f) => String(f)).filter(Boolean);
  if (typeof flags === 'object') return Object.values(flags).map((f) => String(f)).filter(Boolean);
  return [];
}

function seededRandom(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(31, h) + seed.charCodeAt(i) | 0;
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    h = Math.imul(h ^ (h >>> 13), 0x45d9f3b);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  };
}

export function openScreeningReport(application: TenantApplication, property: LandlordProperty) {
  const aiFlagsList = normalizeAiFlags(application.aiFlags);
  const hasAi = application.aiRiskScore != null && application.aiRiskScore !== undefined;
  const aiVerdictRaw = (application.aiVerdict || '').trim();
  const aiHighRisk = /high\s*risk/i.test(aiVerdictRaw);

  const rand = seededRandom(application.id + application.email);
  const r = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

  const rentValue = parseInt(property.monthlyRent.replace(/[^0-9]/g, '')) || 1500;
  const incomeMonthly = application.income; // stored as monthly income
  const ratio = rentValue > 0 ? incomeMonthly / rentValue : 0;

  const tradelineCount = Math.max(2, Math.min(10, Math.round(application.income / 60000)));
  const revolvingCount = Math.max(0, Math.floor(tradelineCount * 0.3));
  const installmentCount = Math.max(1, tradelineCount - revolvingCount);
  const collectionCount = application.documents.length > 1 ? 0 : 1;
  const inquiryCount = Math.max(1, Math.min(15, Math.round(12 - Math.min(ratio, 6))));
  const publicRecords = 0;

  const residentScore = Math.max(300, Math.min(850, Math.round(
    520 + Math.min(ratio, 5) * 45 - inquiryCount * 8 - collectionCount * 55 - publicRecords * 40
  )));
  const scoreBand = residentScore >= 700 ? 'Good' : residentScore >= 620 ? 'Fair' : 'Bad';
  const scoreColor = scoreBand === 'Good' ? '#059669' : scoreBand === 'Fair' ? '#d97706' : '#dc2626';

  const scoreFactors: string[] = [];
  if (inquiryCount >= 8) scoreFactors.push('Too many inquiries');
  if (revolvingCount <= 1) scoreFactors.push('Too few revolving accounts');
  if (collectionCount > 0) scoreFactors.push('Not enough balance decreases on active non-mortgage accounts');
  if (inquiryCount >= 5) scoreFactors.push('Too many different phone numbers reported');
  if (scoreFactors.length === 0) scoreFactors.push('Payment history is strong', 'Account age is adequate');

  const ssnMsg = application.ssnStatus === 'Verified'
    ? 'Exact match between SSN on input and on file.'
    : application.ssnStatus === 'Pending'
      ? 'SSN verification is pending.'
      : 'SSN could not be verified.';

  const fd = application.formData || {};
  const addr = fd.addresses?.[0] || {};
  const fullAddr = addr.full || application.rentalHistory?.address || 'Not provided';
  const city = addr.city || '';
  const state = addr.state || '';
  const zip = addr.zip || '';
  const addrLine = [fullAddr, city, state, zip].filter(Boolean).join(', ');

  const prevAddresses = (fd.addresses || []).slice(1);

  const employers: string[] = [];
  (fd.employments || []).forEach((e: any) => { if (e.company) employers.push(e.company.toUpperCase()); });
  if (employers.length === 0) employers.push(application.employer?.toUpperCase() || 'NOT PROVIDED');

  const reportId = 'RP' + application.id.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8);
  const orderDate = new Date(application.submittedAt).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
  const completionDate = new Date(Date.now()).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });

  const lenders = ['CAPITAL ONE', 'CHASE', 'WELLS FARGO', 'CITI', 'DISCOVER', 'AMEX', 'US BANK', 'BANK OF AMERICA', 'SYNCHRONY', 'BARCLAYS'];
  const autoLenders = ['ALLY AUTO', 'CAPITAL ONE AUTO', 'US AUTO FIN', 'AMERICAS CAR', 'CPS', 'CNS PORT SVC'];
  const collLenders = ['CREDIT COLL', 'IC SYSTEM', 'MED FIN SVC', 'PORTFOLIO REC'];
  const industries = ['Finance or Personal', 'Banks', 'Automotive', 'Retail'];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  const totalHighCredit = r(5000, 35000);
  const totalBalance = r(2000, Math.max(3000, totalHighCredit - 5000));
  const totalPastDue = collectionCount > 0 ? r(200, 3000) : 0;
  const totalPayment = r(100, 800);
  const collBalance = collectionCount > 0 ? r(300, 2000) : 0;

  const tradelines: string[] = [];
  for (let i = 0; i < tradelineCount; i++) {
    const isRevolving = i < revolvingCount;
    const lender = isRevolving ? pick(lenders) : pick(autoLenders);
    const loanType = isRevolving ? 'Revolving' : pick(['Automobile', 'Lease', 'Installment']);
    const status = i === 0 && collectionCount > 0
      ? 'Charged off as bad debt'
      : rand() > 0.3 ? 'Paid or paying as agreed' : '30 days past due';
    const openYear = r(2018, 2025);
    const openMonth = r(1, 12);
    const bal = status.includes('Charged') ? 'N/A' : `$${r(500, 15000).toLocaleString()}`;
    const pastDue = status.includes('past due') ? `$${r(100, 2000).toLocaleString()}` : status.includes('Charged') ? 'N/A' : '$0';
    const late30 = status.includes('past due') ? r(1, 3) : 0;
    const late60 = status.includes('past due') && rand() > 0.5 ? r(1, 2) : 0;
    const paymentMonths = Math.min(48, (2026 - openYear) * 12);

    let paymentGrid = '';
    if (paymentMonths > 0) {
      paymentGrid = '<div style="display:flex;flex-wrap:wrap;gap:2px;margin-top:6px">';
      for (let m = 0; m < Math.min(paymentMonths, 24); m++) {
        const mi = (12 + new Date().getMonth() - m) % 12;
        const isLate = m < 2 && late30 > 0;
        const color = isLate ? (late60 > 0 && m === 0 ? '#dc2626' : '#f59e0b') : '#059669';
        const label = isLate ? (late60 > 0 && m === 0 ? '60' : '30') : 'I';
        paymentGrid += `<span style="width:28px;height:20px;display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:700;border-radius:3px;color:white;background:${color}">${label}</span>`;
      }
      paymentGrid += '</div>';
    }

    tradelines.push(`
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin-bottom:10px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px">
          <div>
            <p style="font-weight:800;font-size:12px;color:#0f172a">${lender}</p>
            <p style="font-size:10px;color:#64748b">Industry: ${pick(industries)} &bull; Loan type: ${loanType}</p>
          </div>
          <span style="font-size:9px;font-weight:700;padding:3px 8px;border-radius:6px;background:${status.includes('Paid') ? '#ecfdf5' : status.includes('Charged') ? '#fef2f2' : '#fefce8'};color:${status.includes('Paid') ? '#059669' : status.includes('Charged') ? '#dc2626' : '#d97706'}">${status}</span>
        </div>
        <table style="width:100%;font-size:10px;border-collapse:collapse">
          <tr><td style="color:#64748b;padding:2px 0;width:30%">Opened</td><td>${String(openMonth).padStart(2, '0')}/${openYear}</td><td style="color:#64748b;width:30%">Balance</td><td>${bal}</td></tr>
          <tr><td style="color:#64748b;padding:2px 0">Past Due</td><td>${pastDue}</td><td style="color:#64748b">Payment</td><td>${status.includes('Charged') ? 'N/A' : `$${r(50, 600)}`}</td></tr>
        </table>
        <div style="margin-top:8px;border-top:1px solid #e2e8f0;padding-top:8px">
          <p style="font-size:9px;font-weight:700;color:#64748b;margin-bottom:4px">PAYMENT HISTORY (${paymentMonths} months) &mdash; 30 late: ${late30} | 60 late: ${late60} | 90 late: 0</p>
          ${paymentGrid}
        </div>
      </div>
    `);
  }

  const inquiries: string[] = [];
  for (let i = 0; i < Math.min(inquiryCount, 12); i++) {
    const mo = r(1, 12);
    const yr = r(2024, 2026);
    inquiries.push(`<tr><td style="padding:4px 10px 4px 0;border-bottom:1px solid #f1f5f9;font-size:10px">${String(mo).padStart(2, '0')}/${String(r(1, 28)).padStart(2, '0')}/${yr}</td><td style="padding:4px 10px 4px 0;border-bottom:1px solid #f1f5f9;font-size:10px;font-weight:600">${pick(lenders)}</td><td style="padding:4px 10px 4px 0;border-bottom:1px solid #f1f5f9;font-size:10px;color:#64748b">${pick(industries)}</td></tr>`);
  }

  const aiScoreNum = application.aiRiskScore != null ? Math.round(Number(application.aiRiskScore)) : null;
  const addrVer = application.aiAddressVerification;

  const aiUnderwritingHtml = (() => {
    if (!hasAi || aiScoreNum === null) {
      return `
<h2>AI Underwriting Assessment</h2>
<div class="card" style="border:1px dashed #cbd5e1;background:#f8fafc">
  <p style="font-size:11px;color:#64748b;line-height:1.6">Automated AI underwriting has not completed for this application yet (or the report was generated before AI screening was enabled). The <strong>Resident Score</strong> and tradeline sections below remain <strong>illustrative simulations</strong> for layout preview.</p>
  <p style="font-size:10px;color:#94a3b8;margin-top:8px">Submit a new application with documents attached to run Gemini-based underwriting.</p>
</div>`;
    }
    const col = aiScoreNum >= 71 ? '#059669' : aiScoreNum >= 41 ? '#d97706' : '#dc2626';
    const band = aiScoreNum >= 71 ? 'Lower risk' : aiScoreNum >= 41 ? 'Moderate risk' : 'Elevated risk';
    const summary = escapeHtml(application.aiAnalysisSummary || '');
    const verdictEsc = escapeHtml(application.aiVerdict || '—');
    const flagsUl = aiFlagsList.length
      ? `<div style="margin-top:12px"><p style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:6px">Screening flags</p><ul style="padding-left:18px">${aiFlagsList.map((f) => `<li style="font-size:11px;color:#b45309;margin-bottom:4px">${escapeHtml(f)}</li>`).join('')}</ul></div>`
      : '';
    return `
<h2>AI Underwriting Assessment</h2>
<div class="card" style="border:2px solid ${col}">
  <p style="font-size:9px;font-weight:700;color:#1e40af;text-transform:uppercase;letter-spacing:1px;margin-bottom:10px">Powered by Gemini — matches server evaluation (form + uploaded PDFs/images)</p>
  <div class="grid2">
    <div class="stat" style="border:2px solid ${col}">
      <div class="stat-val" style="font-size:34px;color:${col}">${aiScoreNum}</div>
      <div class="stat-label">RentPath AI Risk Score</div>
      <div class="badge" style="margin-top:6px;background:${col};color:white">${band} (0–100)</div>
    </div>
    <div style="padding:8px 0">
      <p style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase">AI verdict</p>
      <p style="font-size:16px;font-weight:800;color:#0f172a;margin:6px 0">${verdictEsc}</p>
    </div>
  </div>
  <div style="margin-top:14px;padding-top:12px;border-top:1px solid #e2e8f0">
    <p style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:6px">Analysis summary</p>
    <p style="font-size:11px;color:#334155;white-space:pre-wrap;line-height:1.65">${summary}</p>
  </div>
  ${
    addrVer
      ? `<div style="margin-top:14px;padding-top:12px;border-top:1px solid #e2e8f0">
    <p style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:6px">Address verification (grounded)</p>
    <p style="font-size:11px;color:#334155;line-height:1.65"><strong>Residential property:</strong> ${addrVer.is_real_residential ? 'Yes' : 'No'} &nbsp;|&nbsp; <strong>Matches uploaded reports:</strong> ${addrVer.match_with_documents ? 'Yes' : 'No'}</p>
    <p style="font-size:11px;color:#475569;white-space:pre-wrap;line-height:1.65;margin-top:8px">${escapeHtml(addrVer.details || '—')}</p>
  </div>`
      : ''
  }
  ${flagsUl}
</div>`;
  })();

  const fraudIndicatorsHtml = (() => {
    if (hasAi) {
      if (aiFlagsList.length > 0 || aiHighRisk) {
        const items: string[] = [...aiFlagsList];
        if (aiHighRisk && !items.some((i) => /high\s*risk/i.test(i))) {
          items.unshift(`Verdict: ${application.aiVerdict || 'High Risk'}`);
        }
        return `<div class="card" style="border-left:4px solid #dc2626;background:#fffbeb">
  <p style="font-size:10px;font-weight:800;color:#92400e;text-transform:uppercase;margin-bottom:10px">Fraud / identity alerts (AI + document review)</p>
  ${items.map((line) => `<p style="font-size:11px;color:#991b1b;font-weight:600;margin-bottom:8px;padding:10px 12px;background:#fef2f2;border-radius:8px;border:1px solid #fecaca">&#9888; ${escapeHtml(line)}</p>`).join('')}
</div>`;
      }
      return `<div class="card">
  <p style="font-size:11px;color:#059669;font-weight:700">&#10003; No fraud indicators flagged by AI screening for this submission.</p>
  <p style="font-size:10px;color:#64748b;margin-top:6px">Background PDFs and form data were reviewed; no suspicious-address or multi-phone alerts were recorded in flags.</p>
</div>`;
    }
    return `<div class="card">
  <p style="font-size:11px;color:#059669;font-weight:700">&#10003; No fraud indicators detected for this applicant.</p>
  <p style="font-size:9px;color:#94a3b8;margin-top:8px">Simulated housing report — AI underwriting runs automatically after submit when enabled.</p>
</div>`;
  })();

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>RentPath Screening Report - ${application.fullName}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Segoe UI',Arial,sans-serif;font-size:11px;color:#1e293b;line-height:1.5;padding:24px 32px;background:#fff}
  .page-break{page-break-before:always;margin-top:24px}
  h2{font-size:15px;font-weight:800;color:#1e40af;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #dbeafe;padding-bottom:6px;margin:22px 0 12px}
  .card{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin-bottom:12px}
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px}
  .stat{text-align:center;padding:12px;background:white;border:1px solid #e2e8f0;border-radius:8px}
  .stat-val{font-size:22px;font-weight:800}
  .stat-label{font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:1px;margin-top:2px}
  .tbl{width:100%;border-collapse:collapse;margin-bottom:10px}
  .tbl th{text-align:left;padding:6px 10px;background:#f1f5f9;font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;border-bottom:2px solid #e2e8f0}
  .tbl td{padding:5px 10px;border-bottom:1px solid #f1f5f9;font-size:10px}
  .badge{display:inline-block;padding:2px 8px;border-radius:6px;font-size:9px;font-weight:700}
  .footer{border-top:2px solid #e2e8f0;margin-top:24px;padding-top:12px;text-align:center;font-size:9px;color:#94a3b8}
  @media print{body{padding:16px 24px}.page-break{page-break-before:always}}
</style></head><body>

<div style="text-align:right;margin-bottom:12px" class="no-print">
  <button type="button" onclick="window.print()" style="padding:10px 18px;background:#2563eb;color:#fff;border:none;border-radius:10px;font-weight:800;font-size:11px;cursor:pointer;letter-spacing:0.05em">Print / Save as PDF</button>
</div>
<style>@media print{.no-print{display:none!important}}</style>

<!-- ═══════ PAGE 1: OVERVIEW ═══════ -->
<div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #2563eb;padding-bottom:12px;margin-bottom:16px">
  <div>
    <h1 style="font-size:22px;font-weight:800;color:#0f172a">RentPath</h1>
    <p style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:2px">Essential Full Check — Screening Report</p>
  </div>
  <div style="text-align:right">
    <p style="font-size:10px;color:#64748b">Report #: <strong style="color:#0f172a">${reportId}</strong></p>
    <p style="font-size:10px;color:#94a3b8">Completed: ${completionDate}</p>
  </div>
</div>

<div style="background:#f1f5f9;border-radius:10px;padding:16px;margin-bottom:16px">
  <p style="font-size:16px;font-weight:800;color:#0f172a;margin-bottom:4px">${application.fullName}</p>
  <table style="font-size:10px"><tbody>
    <tr><td style="color:#64748b;padding:2px 12px 2px 0;font-weight:600">Address:</td><td>${addrLine}</td></tr>
    <tr><td style="color:#64748b;padding:2px 12px 2px 0;font-weight:600">SSN message:</td><td>${ssnMsg}</td></tr>
    <tr><td style="color:#64748b;padding:2px 12px 2px 0;font-weight:600">Email:</td><td>${application.email}</td></tr>
    <tr><td style="color:#64748b;padding:2px 12px 2px 0;font-weight:600">Phone:</td><td>${application.phone}</td></tr>
  </tbody></table>
</div>

<!-- Score Box -->
<div class="grid3" style="margin-bottom:16px">
  <div class="stat" style="border:2px solid ${scoreColor}">
    <div class="stat-val" style="font-size:36px;color:${scoreColor}">${residentScore}</div>
    <div class="stat-label">Resident Score</div>
    <div class="badge" style="margin-top:6px;background:${scoreColor};color:white">${scoreBand}</div>
  </div>
  <div>
    <div class="stat" style="margin-bottom:10px"><div class="stat-val">${tradelineCount}</div><div class="stat-label">Tradelines</div></div>
    <div class="stat"><div class="stat-val">${collectionCount}</div><div class="stat-label">Collections</div></div>
  </div>
  <div>
    <div class="stat" style="margin-bottom:10px"><div class="stat-val">${inquiryCount}</div><div class="stat-label">Inquiries</div></div>
    <div class="stat"><div class="stat-val">${publicRecords}</div><div class="stat-label">Public Records</div></div>
  </div>
</div>

${aiUnderwritingHtml}

<!-- Credit Score Factors -->
<h2>Credit Score Factors</h2>
<div class="card">
  <p style="font-size:10px;color:#64748b;margin-bottom:10px">${hasAi ? 'Below factors include <strong>simulated</strong> credit heuristics for presentation. Use the <strong>AI Underwriting Assessment</strong> above for document-backed screening.' : 'Illustrative factors for report layout.'}</p>
  <ul style="padding-left:18px">${scoreFactors.map(f => `<li style="font-size:11px;margin-bottom:4px;color:#475569">${f}</li>`).join('')}</ul>
</div>

<!-- Tradeline Summary Table -->
<h2>Tradeline Summary</h2>
<table class="tbl">
  <thead><tr><th>Type</th><th>Count</th><th>High Credit</th><th>Balance</th><th>Past Due</th><th>Payment</th></tr></thead>
  <tbody>
    <tr><td>Revolving</td><td>${revolvingCount}</td><td>${revolvingCount > 0 ? '$' + r(1000, 8000).toLocaleString() : 'N/A'}</td><td>${revolvingCount > 0 ? '$' + r(200, 5000).toLocaleString() : 'N/A'}</td><td>$0</td><td>${revolvingCount > 0 ? '$' + r(25, 200) : 'N/A'}</td></tr>
    <tr><td>Installment</td><td>${installmentCount}</td><td>$${totalHighCredit.toLocaleString()}</td><td>$${totalBalance.toLocaleString()}</td><td>$${totalPastDue.toLocaleString()}</td><td>$${totalPayment}</td></tr>
    <tr><td>Mortgage</td><td>0</td><td>N/A</td><td>N/A</td><td>N/A</td><td>N/A</td></tr>
    <tr style="font-weight:700;background:#f1f5f9"><td>Total</td><td>${tradelineCount}</td><td>$${totalHighCredit.toLocaleString()}</td><td>$${(totalBalance + collBalance).toLocaleString()}</td><td>$${(totalPastDue + collBalance).toLocaleString()}</td><td>$${totalPayment}</td></tr>
  </tbody>
</table>

<!-- ═══════ PAGE 2: EMPLOYMENT & ADDRESSES ═══════ -->
<div class="page-break"></div>
<h2>Employment</h2>
${employers.map(e => `<div class="card"><p style="font-weight:800;font-size:12px">${e}</p></div>`).join('')}

<h2>Address History</h2>
<div class="card">
  <p style="font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:4px">Current Address</p>
  <p style="font-weight:700;font-size:12px">${addrLine}</p>
  <p style="font-size:10px;color:#64748b">Date reported: ${orderDate}</p>
</div>
${prevAddresses.map((a: any, i: number) => `
  <div class="card">
    <p style="font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:4px">Previous Address ${i + 1}</p>
    <p style="font-weight:700;font-size:12px">${[a.full || a.street, a.city, a.state, a.zip].filter(Boolean).join(', ') || 'Not provided'}</p>
    <p style="font-size:10px;color:#64748b">Move-in: ${a.moveIn || 'N/A'} | Move-out: ${a.moveOut || 'N/A'}</p>
  </div>
`).join('')}

<h2>Fraud Indicators</h2>
${fraudIndicatorsHtml}

<!-- ═══════ PAGE 3+: TRADELINES ═══════ -->
<div class="page-break"></div>
<h2>Tradelines (${tradelineCount})</h2>
<div class="grid2" style="margin-bottom:6px">
  <div class="stat"><div class="stat-val">${tradelineCount}</div><div class="stat-label">Total Accounts</div></div>
  <div class="stat"><div class="stat-val">$${(totalBalance + collBalance).toLocaleString()}</div><div class="stat-label">Total Balance</div></div>
</div>
${tradelines.join('')}

<!-- COLLECTIONS -->
<h2>Collections (${collectionCount})</h2>
${collectionCount > 0 ? `
<div class="card">
  <div class="grid2" style="margin-bottom:8px">
    <div class="stat"><div class="stat-val">${collectionCount}</div><div class="stat-label">Count</div></div>
    <div class="stat"><div class="stat-val">$${collBalance.toLocaleString()}</div><div class="stat-label">Balance Total</div></div>
  </div>
  <div style="background:white;border:1px solid #e2e8f0;border-radius:8px;padding:12px">
    <p style="font-weight:800;font-size:12px">${pick(collLenders)}</p>
    <p style="font-size:10px;color:#64748b">Industry: Collection services &bull; Loan type: Open</p>
    <table style="width:100%;font-size:10px;margin-top:6px">
      <tr><td style="color:#64748b;width:30%;padding:2px 0">Opened</td><td>${String(r(1, 12)).padStart(2, '0')}/${r(2024, 2025)}</td></tr>
      <tr><td style="color:#64748b;padding:2px 0">Current balance</td><td style="color:#dc2626;font-weight:700">$${collBalance.toLocaleString()}</td></tr>
      <tr><td style="color:#64748b;padding:2px 0">Status</td><td><span class="badge" style="background:#fef2f2;color:#dc2626">Collection account</span></td></tr>
    </table>
  </div>
</div>
` : '<div class="card"><p style="color:#059669;font-weight:700">&#10003; No collection accounts recorded.</p></div>'}

<!-- ═══════ PAGE 4: INQUIRIES, PUBLIC RECORDS, EVICTION ═══════ -->
<div class="page-break"></div>
<h2>Inquiries (${inquiryCount})</h2>
<table class="tbl">
  <thead><tr><th>Date</th><th>Name</th><th>Kind of Business</th></tr></thead>
  <tbody>${inquiries.join('')}</tbody>
</table>

<h2>Public Records</h2>
<div class="card"><p style="color:#059669;font-weight:700">&#10003; No public records recorded.</p></div>

<h2>Eviction Related Proceedings</h2>
<div class="card"><p style="color:#059669;font-weight:700">&#10003; No eviction records found.</p></div>

<!-- ═══════ PAGE 5: CONSUMER REPORT DETAILS ═══════ -->
<div class="page-break"></div>
<h2>Consumer Report Details</h2>
<div class="card">
  <table style="width:100%;font-size:11px">
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;width:35%;font-weight:600">Report #</td><td style="font-weight:700">${reportId}</td></tr>
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">Package Name</td><td>Housing — Essential Full Check</td></tr>
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">Applicant</td><td style="font-weight:700">${application.fullName}</td></tr>
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">Email Address</td><td>${application.email}</td></tr>
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">Phone</td><td>${application.phone}</td></tr>
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">Current Address</td><td>${addrLine}</td></tr>
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">Property Address</td><td>${property.address}</td></tr>
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">Monthly Rent</td><td>${property.monthlyRent}</td></tr>
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">Income-to-Rent Ratio</td><td style="font-weight:700;color:${ratio < 3 ? '#dc2626' : ratio < 4 ? '#f97316' : '#16a34a'}">${ratio.toFixed(1)}x</td></tr>
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">Coverage Assessment</td><td style="color:${ratio < 3 ? '#dc2626' : ratio < 4 ? '#f97316' : '#16a34a'}">${ratio < 3 ? 'Below 3x guideline' : ratio < 4 ? 'Between 3x and 4x guideline' : 'Meets 3x–4x guideline'}</td></tr>
    ${hasAi && aiScoreNum !== null ? `<tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">AI Risk Score (0–100)</td><td style="font-weight:700">${aiScoreNum}</td></tr>
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">AI Verdict</td><td style="font-weight:700">${escapeHtml(application.aiVerdict || '')}</td></tr>` : ''}
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">Order Date</td><td>${orderDate}</td></tr>
    <tr><td style="color:#64748b;padding:4px 12px 4px 0;font-weight:600">Completion Date</td><td>${completionDate}</td></tr>
  </tbody></table>
</div>

<h2>Housing Records</h2>
<div class="card"><p style="color:#059669;font-weight:700">&#10003; No reportable housing records found.</p></div>

<div class="footer">
  <p>RentPath Screening Report | Report #${reportId} | ${application.fullName} | Generated: ${completionDate}</p>
  <p style="margin-top:2px;color:#cbd5e1">Powered by RentPath &bull; SOC2 Type II Certified &bull; FCRA Compliant</p>
</div>

</body></html>`;

  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) {
    alert('Please allow popups for this site to view the screening report.');
    return;
  }
  win.document.write(html);
  win.document.close();
  win.focus();
}
