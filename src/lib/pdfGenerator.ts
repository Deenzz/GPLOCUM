import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CurrencyCode, LocumShift, PractitionerProfile } from '../types/locum';
import {
  buildClinicSummaries,
  computeSummary,
  formatHours,
  formatMoney,
  formatShortDate,
  shiftTotal,
  todayIso,
} from './calculations';

export interface PdfExportOptions {
  title: string;
  subtitle?: string;
  invoiceRef?: string;
  cur: CurrencyCode;
  shifts: LocumShift[];
  profile: PractitionerProfile;
  includeClinicBreakdown: boolean;
  includeBankDetails: boolean;
  includeNotes: boolean;
  customNote?: string;
}

export function generateLocumPdf(opts: PdfExportOptions): { blob: Blob; filename: string } {
  const {
    title,
    subtitle,
    invoiceRef,
    cur,
    shifts,
    profile,
    includeClinicBreakdown,
    includeBankDetails,
    includeNotes,
    customNote,
  } = opts;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;

  const sorted = [...shifts].sort((a, b) => a.date.localeCompare(b.date));
  const summary = computeSummary(sorted);

  // Accent bar at very top
  doc.setFillColor(15, 118, 110); // Deep Clinical Teal (#0f766e)
  doc.rect(0, 0, pageWidth, 6, 'F');

  let y = 44;

  // Header Left: Statement Title + Subtitle
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(20, 25, 35);
  doc.text(title || 'Locum Payment Statement', margin, y);

  // Header Right: Meta info
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  const generatedLabel = `Issued ${new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })}`;
  doc.text(generatedLabel, pageWidth - margin, y - 4, { align: 'right' });
  if (invoiceRef) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 118, 110);
    doc.text(`Ref: ${invoiceRef}`, pageWidth - margin, y + 10, { align: 'right' });
  }

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  if (subtitle) {
    doc.text(subtitle, margin, y);
    y += 16;
  }

  // Practitioner block (if filled)
  const hasProfile = Boolean(profile.name || profile.regNo || profile.email || profile.phone);
  if (hasProfile) {
    y += 4;
    doc.setDrawColor(228, 231, 236);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(20, 25, 35);
    const nameLine = [profile.name, profile.regNo ? `(${profile.regNo})` : ''].filter(Boolean).join(' ');
    if (nameLine) {
      doc.text(nameLine, margin, y);
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    const contactLine = [profile.email, profile.phone].filter(Boolean).join('  ·  ');
    if (contactLine) {
      doc.text(contactLine, pageWidth - margin, y, { align: 'right' });
    }
    y += 14;
  } else {
    y += 8;
  }

  // Summary KPI Strip
  const boxGap = 10;
  const boxW = (contentWidth - boxGap * 3) / 4;
  const boxH = 52;
  const boxes: { label: string; value: string; sub: string; color: [number, number, number] }[] = [
    {
      label: 'TOTAL EARNED',
      value: formatMoney(summary.totalEarned, cur),
      sub: `${summary.shiftCount} shift${summary.shiftCount === 1 ? '' : 's'} · ${formatHours(summary.totalHours)}`,
      color: [20, 25, 35],
    },
    {
      label: 'RECEIVED',
      value: formatMoney(summary.totalPaid, cur),
      sub: `${summary.collectionRate}% collected`,
      color: [5, 150, 105],
    },
    {
      label: 'STILL OWED',
      value: formatMoney(summary.totalPending, cur),
      sub: `${summary.pendingCount} awaiting`,
      color: [180, 83, 9],
    },
    {
      label: 'EFFECTIVE RATE',
      value: `${formatMoney(summary.effectiveHourlyRate, cur)}/h`,
      sub: `Incentives ${formatMoney(summary.totalIncentive, cur)}`,
      color: [15, 118, 110],
    },
  ];

  boxes.forEach((box, idx) => {
    const x = margin + idx * (boxW + boxGap);
    doc.setFillColor(246, 247, 249);
    doc.setDrawColor(228, 231, 236);
    doc.setLineWidth(0.75);
    doc.roundedRect(x, y, boxW, boxH, 5, 5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(box.label, x + 10, y + 14);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...box.color);
    doc.text(box.value, x + 10, y + 31);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(box.sub, x + 10, y + 43);
  });

  y += boxH + 22;

  // Optional Clinic Breakdown Table
  if (includeClinicBreakdown && sorted.length > 0) {
    const clinics = buildClinicSummaries(sorted);
    if (clinics.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(20, 25, 35);
      doc.text('Summary by Clinic / Hospital', margin, y);
      y += 6;

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Clinic / Hospital', 'Shifts', 'Hours', 'Incentives', 'Paid', 'Owed', 'Total']],
        body: clinics.map((c) => [
          c.facility,
          String(c.shiftCount),
          formatHours(c.totalHours),
          c.totalIncentive > 0 ? formatMoney(c.totalIncentive, cur) : '—',
          formatMoney(c.totalPaid, cur),
          formatMoney(c.totalPending, cur),
          formatMoney(c.totalEarned, cur),
        ]),
        theme: 'plain',
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [71, 85, 105],
          fontStyle: 'bold',
          fontSize: 8,
          cellPadding: { top: 6, right: 6, bottom: 6, left: 6 },
        },
        bodyStyles: {
          fontSize: 8.5,
          textColor: [30, 41, 59],
          cellPadding: { top: 5.5, right: 6, bottom: 5.5, left: 6 },
          lineColor: [228, 231, 236],
          lineWidth: { bottom: 0.5 },
        },
        columnStyles: {
          1: { halign: 'right' },
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right', textColor: [5, 150, 105] },
          5: { halign: 'right', textColor: [180, 83, 9] },
          6: { halign: 'right', fontStyle: 'bold' },
        },
      });

      const docWithTable = doc as jsPDF & { lastAutoTable?: { finalY: number } };
      y = (docWithTable.lastAutoTable?.finalY ?? y) + 20;
    }
  }

  // Shifts Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(20, 25, 35);
  doc.text('Itemized Shift Log', margin, y);
  y += 6;

  if (sorted.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text('No shifts included in this statement.', margin, y + 18);
    y += 40;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin, bottom: 54 },
      head: [['Date', 'Clinic / Hospital', 'Hrs', 'Rate', 'Incentive', 'Total', 'Status']],
      body: sorted.map((s) => {
        const clinicLabel = includeNotes && s.notes
          ? `${s.facility}\n${s.notes}`
          : s.department
            ? `${s.facility} (${s.department})`
            : s.facility;
        return [
          formatShortDate(s.date),
          clinicLabel,
          formatHours(s.hours),
          formatMoney(s.rate, cur),
          s.incentive > 0 ? formatMoney(s.incentive, cur) : '—',
          formatMoney(shiftTotal(s), cur),
          s.status === 'paid' ? 'Paid' : 'Awaiting',
        ];
      }),
      foot: [
        [
          'Total',
          `${sorted.length} shift${sorted.length === 1 ? '' : 's'}`,
          formatHours(summary.totalHours),
          '',
          formatMoney(summary.totalIncentive, cur),
          formatMoney(summary.totalEarned, cur),
          summary.totalPending > 0 ? `${formatMoney(summary.totalPending, cur)} due` : 'Settled',
        ],
      ],
      theme: 'plain',
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        cellPadding: { top: 7, right: 6, bottom: 7, left: 6 },
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [30, 41, 59],
        cellPadding: { top: 6, right: 6, bottom: 6, left: 6 },
        lineColor: [228, 231, 236],
        lineWidth: { bottom: 0.5 },
        valign: 'top',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [20, 25, 35],
        fontStyle: 'bold',
        fontSize: 8.5,
        cellPadding: { top: 7, right: 6, bottom: 7, left: 6 },
      },
      columnStyles: {
        0: { cellWidth: 68 },
        1: { cellWidth: 'auto' },
        2: { halign: 'right', cellWidth: 42 },
        3: { halign: 'right', cellWidth: 66 },
        4: { halign: 'right', cellWidth: 66 },
        5: { halign: 'right', fontStyle: 'bold', cellWidth: 74 },
        6: { halign: 'right', cellWidth: 66 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 6) {
          if (data.cell.raw === 'Paid') {
            data.cell.styles.textColor = [5, 150, 105];
            data.cell.styles.fontStyle = 'bold';
          } else {
            data.cell.styles.textColor = [180, 83, 9];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
    });

    const docWithTable = doc as jsPDF & { lastAutoTable?: { finalY: number } };
    y = (docWithTable.lastAutoTable?.finalY ?? y) + 22;
  }

  // Remittance / Bank details & Notes box
  const noteText = customNote ?? profile.defaultNote;
  const hasBank = includeBankDetails && Boolean(profile.bankName || profile.bankAccount || profile.paymentTerms);
  if (hasBank || noteText) {
    if (y > pageHeight - 130) {
      doc.addPage();
      y = 48;
    }

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    const boxLines: string[] = [];
    if (hasBank) {
      if (profile.bankName || profile.bankAccount) {
        boxLines.push(`Bank details: ${[profile.bankName, profile.bankAccount].filter(Boolean).join('  ·  ')}`);
      }
      if (profile.paymentTerms) {
        boxLines.push(`Terms: ${profile.paymentTerms}`);
      }
    }
    if (noteText) {
      const wrapped = doc.splitTextToSize(noteText, contentWidth - 24) as string[];
      boxLines.push(...wrapped);
    }

    const footerBoxH = 22 + boxLines.length * 13;
    doc.roundedRect(margin, y, contentWidth, footerBoxH, 5, 5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text('PAYMENT DETAILS & NOTES', margin + 12, y + 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    let ly = y + 28;
    for (const line of boxLines) {
      doc.text(line, margin + 12, ly);
      ly += 13;
    }
  }

  // Add page numbers on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('Generated by My Locum Ledger', margin, pageHeight - 24);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 24, { align: 'right' });
  }

  const slug = (invoiceRef || 'statement').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const filename = `locum-${slug || 'statement'}-${todayIso()}.pdf`;
  return {
    blob: doc.output('blob'),
    filename,
  };
}
