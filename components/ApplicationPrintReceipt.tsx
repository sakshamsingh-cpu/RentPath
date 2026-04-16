import { TenantApplication } from '../types';

function row(label: string, value: string) {
  return `<tr><td class="lbl">${label}</td><td class="val">${value}</td></tr>`;
}

function heading(text: string) {
  return `<h3 class="hd">${text}</h3>`;
}

function sub(text: string) {
  return `<p class="sub">${text}</p>`;
}

function tableWrap(rows: string) {
  return `<table class="tbl"><tbody>${rows}</tbody></table>`;
}

function buildFullFormHtml(fd: any, unitNumbers: string[]) {
  let html = '';

  html += heading('1. Personal Details');
  html += tableWrap(
    row('First Name', fd.firstName || 'N/A') +
    row('Middle Name', fd.middleName || '—') +
    row('Last Name', fd.lastName || 'N/A') +
    row('Date of Birth', fd.dob || 'N/A') +
    row('Email', fd.email || 'N/A') +
    row('Phone', fd.phone || 'N/A') +
    row('SSN / SIN', fd.ssn ? '***-**-' + fd.ssn.slice(-4) : 'Not provided') +
    row('Driver License #', fd.dl || 'Not provided') +
    row('Consent to Credit Check', fd.consent ? 'Yes' : 'No')
  );

  html += heading('2. Address History');
  (fd.addresses || []).forEach((a: any, i: number) => {
    html += sub(i === 0 ? 'Current Address' : `Previous Address #${i}`);
    html += tableWrap(
      row('Full Address', a.full || 'N/A') +
      row('Street', a.street || '—') +
      row('Apt / Unit / Suite', a.unit || '—') +
      row('City', a.city || '—') +
      row('State / Province', a.state || '—') +
      row('Country', a.country || '—') +
      row('Postal / Zip Code', a.zip || '—') +
      row('Residential Status', a.status || 'N/A') +
      row('Monthly Rent', a.rent || 'N/A') +
      row('Move-in Date', a.moveIn || 'N/A') +
      row('Move-out Date', a.moveOut || 'Current') +
      row('Reason for Moving', a.reason || '—') +
      row('Landlord Name', `${a.llFirst || ''} ${a.llLast || ''}`.trim() || '—') +
      row('Landlord Phone', a.llPhone || '—') +
      row('Landlord Email', a.llEmail || '—')
    );
  });

  html += heading('3. Occupants');
  (fd.occupants || []).forEach((o: any, i: number) => {
    html += sub(`Occupant ${i + 1} (${o.type || 'N/A'})`);
    html += tableWrap(
      row('First Name', o.first || 'N/A') +
      row('Middle Name', o.middle || '—') +
      row('Last Name', o.last || 'N/A') +
      row('Email', o.email || '—') +
      row('Phone', o.phone || '—') +
      row('Relationship', o.relation || '—')
    );
  });

  html += heading('4. Employment');
  (fd.employments || []).forEach((e: any, i: number) => {
    html += sub(`Employment ${i + 1}`);
    html += tableWrap(
      row('Employment Status', e.status || 'N/A') +
      row('Company Name', e.company || 'N/A') +
      row('Position', e.position || 'N/A') +
      row('Length of Employment', e.length || 'N/A') +
      row('Company Website', e.website || '—') +
      row('Company LinkedIn', e.linkedin || '—') +
      row('Additional Notes', e.notes || '—') +
      row('Reference Name', `${e.refFirst || ''} ${e.refLast || ''}`.trim() || '—') +
      row('Reference Phone', e.refPhone || '—') +
      row('Reference Email', e.refEmail || '—')
    );
  });

  html += heading('5. Income');
  html += tableWrap(
    row('Personal Annual Income', fd.personalIncome || 'N/A') +
    row('Household Annual Income', fd.householdIncome || 'N/A')
  );
  if ((fd.sources || []).length > 0) {
    html += sub('Income Sources');
    html += tableWrap(
      (fd.sources || []).map((s: any, i: number) =>
        row(`Source ${i + 1}: ${s.source || 'N/A'}`, `${s.amount || 'N/A'} (annually)`)
      ).join('')
    );
  }

  html += heading('6. Guarantor / Co-signer');
  let cosignerRows = row('Has Co-signer', fd.hasCosigner || 'No');
  if (fd.hasCosigner === 'Yes' && fd.cosigner) {
    cosignerRows +=
      row('First Name', fd.cosigner.first || 'N/A') +
      row('Last Name', fd.cosigner.last || 'N/A') +
      row('Relationship', fd.cosigner.relation || '—') +
      row('Email', fd.cosigner.email || '—') +
      row('Phone', fd.cosigner.phone || '—');
  }
  html += tableWrap(cosignerRows);

  html += heading('7. Pets');
  html += tableWrap(row('Number of Pets', fd.petCount || 'No pets'));
  (fd.pets || []).forEach((p: any, i: number) => {
    html += sub(`Pet ${i + 1}`);
    html += tableWrap(
      row('Type of Animal', p.type || 'N/A') +
      row('Breed', p.breed || 'N/A') +
      row('Weight (lbs)', p.weight || '—') +
      row('Age', p.age || '—') +
      row('Sex', p.sex || '—') +
      row('Spayed / Neutered', p.fixed || '—')
    );
  });

  html += heading('8. Vehicles');
  html += tableWrap(row('Number of Vehicles', fd.vehicleCount || 'No vehicles'));
  (fd.vehicles || []).forEach((v: any, i: number) => {
    html += sub(`Vehicle ${i + 1}`);
    html += tableWrap(
      row('Make', v.make || 'N/A') +
      row('Model', v.model || 'N/A') +
      row('Year', v.year || '—') +
      row('License Plate', v.plate || '—')
    );
  });

  html += heading('9. Lifestyle & Disclosures');
  let discRows =
    row('Smoke / Vape', fd.smoke || 'No') +
    row('Given Notice to Landlord', fd.notice || 'No') +
    row('Ever Evicted', fd.evicted || 'No');
  if (fd.evicted === 'Yes') discRows += row('Eviction Details', fd.evictedReason || 'N/A');
  discRows += row('Ever Refused to Pay Rent', fd.refusedPay || 'No');
  if (fd.refusedPay === 'Yes') discRows += row('Refusal Details', fd.refusedPayReason || 'N/A');
  discRows += row('Criminal Record', fd.criminal || 'No');
  if (fd.criminal === 'Yes') discRows += row('Criminal Details', fd.criminalReason || 'N/A');
  discRows += row('Additional Lifestyle Notes', fd.briefDesc || '—');
  html += tableWrap(discRows);

  html += heading('10. Personal Message to Landlord');
  html += `<p style="white-space:pre-wrap;margin:0 0 12px">${fd.message || '— No message provided —'}</p>`;

  html += heading('11. Uploaded Documents');
  if ((fd.files || []).length > 0) {
    html += tableWrap(
      (fd.files || []).map((f: any, i: number) =>
        row(`Document ${i + 1}`, `${f.name} (${f.type || 'Unknown type'})`)
      ).join('')
    );
  } else {
    html += '<p style="color:#94a3b8">No documents uploaded.</p>';
  }

  if (unitNumbers.length > 0) {
    html += heading('12. Units Applied For');
    html += `<p>${unitNumbers.join(', ')}</p>`;
  }

  return html;
}

function buildFallbackHtml(app: TenantApplication, unitNumbers: string[]) {
  let html = '';

  html += heading('1. Applicant Information');
  html += tableWrap(
    row('Full Name', app.fullName) +
    row('Email', app.email) +
    row('Phone', app.phone) +
    row('SSN / ITIN Status', app.ssnStatus)
  );

  html += heading('2. Employment & Income');
  html += tableWrap(
    row('Employer', app.employer) +
    row('Job Title', app.jobTitle) +
    row('Annual Income', `$${app.income.toLocaleString()}`)
  );

  html += heading('3. Rental History');
  html += tableWrap(
    row('Previous Address', app.rentalHistory.address) +
    row('Duration', app.rentalHistory.duration) +
    row('Monthly Payment', app.rentalHistory.monthlyPayment)
  );

  html += heading('4. Documents');
  if (app.documents.length > 0) {
    html += tableWrap(
      app.documents.map((d, i) => row(`Document ${i + 1}`, `${d.name} (${d.type})`)).join('')
    );
  } else {
    html += '<p style="color:#94a3b8">No documents uploaded.</p>';
  }

  if (unitNumbers.length > 0) {
    html += heading('5. Units Applied For');
    html += `<p>${unitNumbers.join(', ')}</p>`;
  }

  return html;
}

const PAGE_CSS = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, Helvetica, sans-serif; font-size: 11px; color: #1e293b; line-height: 1.6; padding: 20px 32px; }
  .tbl { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  .tbl td { padding: 5px 10px 5px 0; vertical-align: top; border-bottom: 1px solid #f1f5f9; }
  .lbl { font-weight: 600; color: #64748b; font-size: 10px; width: 35%; }
  .val { font-size: 11px; color: #0f172a; }
  .hd { font-size: 13px; font-weight: 800; color: #1e40af; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid #dbeafe; padding-bottom: 4px; margin: 18px 0 8px 0; }
  .sub { font-weight: 700; font-size: 11px; color: #334155; margin: 10px 0 4px 0; }
  .header { border-bottom: 3px solid #2563eb; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
  .header h1 { font-size: 24px; font-weight: 800; color: #0f172a; }
  .header p { font-size: 10px; color: #64748b; margin: 0; }
  .header strong { color: #0f172a; }
  .prop-box { background: #f1f5f9; padding: 10px 14px; border-radius: 6px; margin-bottom: 14px; }
  .prop-box p { margin: 0; }
  .notice { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 8px 14px; margin-bottom: 16px; font-size: 10px; color: #1e40af; font-weight: 600; }
  .footer { border-top: 2px solid #e2e8f0; margin-top: 28px; padding-top: 12px; text-align: center; font-size: 9px; color: #94a3b8; }
  @media print { body { padding: 16px 28px; } }
`;

export function openPrintReceipt(opts: {
  formData: any;
  application?: TenantApplication | null;
  applicationId: string;
  submittedAt: string;
  propertyAddress: string;
  propertyRent: string;
  unitNumbers?: string[];
}) {
  const { formData: fd, application, applicationId, submittedAt, propertyAddress, propertyRent, unitNumbers = [] } = opts;
  const hasFullForm = !!(fd && (fd.firstName || fd.lastName || fd.addresses));

  let bodyContent: string;
  if (hasFullForm) {
    bodyContent = buildFullFormHtml(fd, unitNumbers);
  } else if (application) {
    bodyContent = buildFallbackHtml(application, unitNumbers);
  } else {
    bodyContent = '<p style="text-align:center;padding:40px;color:#94a3b8">No application data available.</p>';
  }

  const unitStr = unitNumbers.length > 0 ? ` | Unit${unitNumbers.length > 1 ? 's' : ''}: ${unitNumbers.join(', ')}` : '';

  const fullHtml = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>RentPath - Application ${applicationId}</title>
<style>${PAGE_CSS}</style></head><body>
<div class="header">
  <div><h1>RentPath</h1><p style="font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:2px">Tenant Submitted Application</p></div>
  <div style="text-align:right"><p>Reference: <strong>${applicationId}</strong></p><p style="color:#94a3b8">Submitted: ${submittedAt}</p></div>
</div>
<div class="prop-box">
  <p style="font-weight:700;font-size:12px">Property: ${propertyAddress}${unitStr}</p>
  <p style="font-size:10px;color:#64748b;margin-top:2px">Monthly Rent: ${propertyRent}</p>
</div>
<div class="notice">&#9432; This document contains the information submitted by the applicant.</div>
${bodyContent}
<div class="footer">RentPath — Tenant Submitted Application | Reference: ${applicationId} | Submitted: ${submittedAt}</div>
</body></html>`;

  const printWin = window.open('', '_blank', 'width=800,height=900');
  if (!printWin) {
    alert('Please allow popups for this site to download the PDF.');
    return;
  }
  printWin.document.write(fullHtml);
  printWin.document.close();
  printWin.focus();
  setTimeout(() => {
    printWin.print();
  }, 400);
}
