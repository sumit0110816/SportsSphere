import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { RegistrationApplicant, SportEvent } from '../types';

function safeFileName(name: string): string {
  return (name || 'event')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildRows(rows: RegistrationApplicant[]) {
  return rows.map((r) => [
    r.registrationId || r.id,
    r.name,
    r.email || '—',
    r.phone || '—',
    r.teamName || r.teamOrCollege || 'Individual',
    r.participationType || 'Individual',
    r.appliedAt || '—',
    r.status === 'Approved' ? 'Confirmed' : r.status === 'Declined' ? 'Rejected' : 'Pending',
    r.feeStatus || 'Pending',
  ]);
}

const HEADERS = [
  'Registration ID',
  'Participant Name',
  'Email',
  'Phone',
  'Team Name',
  'Participation',
  'Registration Date',
  'Registration Status',
  'Payment Status',
];

export function exportParticipantsCSV(event: SportEvent, rows: RegistrationApplicant[]) {
  const exportDate = new Date().toLocaleString();
  const metaLines = [
    ['Event Name', event.title],
    ['Event Date', event.date || 'TBD'],
    ['Event Venue', `${event.venue || ''}${event.city ? `, ${event.city}` : ''}`],
    ['Export Date', exportDate],
    [],
    HEADERS,
  ];

  const dataRows = rows.length > 0 ? buildRows(rows) : [['No participants match the current filters.']];
  const allRows = [...metaLines, ...dataRows];

  const csvContent = allRows
    .map((row) =>
      row
        .map((cell) => {
          const str = String(cell ?? '');
          return `"${str.replace(/"/g, '""')}"`;
        })
        .join(',')
    )
    .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeFileName(event.title)}-participants.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportParticipantsExcel(event: SportEvent, rows: RegistrationApplicant[]) {
  const exportDate = new Date().toLocaleString();
  const sheetData = [
    ['Event Name', event.title],
    ['Event Date', event.date || 'TBD'],
    ['Event Venue', `${event.venue || ''}${event.city ? `, ${event.city}` : ''}`],
    ['Export Date', exportDate],
    [],
    HEADERS,
    ...(rows.length > 0 ? buildRows(rows) : [['No participants match the current filters.']]),
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Participants');
  XLSX.writeFile(workbook, `${safeFileName(event.title)}-participants.xlsx`);
}

export function exportParticipantsPDF(event: SportEvent, rows: RegistrationApplicant[]) {
  const doc = new jsPDF({ orientation: 'landscape' });
  const exportDate = new Date().toLocaleString();

  doc.setFontSize(15);
  doc.text(`SportSync Participant List — ${event.title}`, 14, 16);

  doc.setFontSize(10);
  doc.setTextColor(80);
  doc.text(`Event Date: ${event.date || 'TBD'}   |   Venue: ${event.venue || 'TBD'}`, 14, 23);
  doc.text(`Exported: ${exportDate}   |   Total Listed: ${rows.length}`, 14, 29);

  autoTable(doc, {
    startY: 35,
    head: [HEADERS],
    body:
      rows.length > 0
        ? buildRows(rows)
        : [['—', 'No participants match the current filters.', '—', '—', '—', '—', '—', '—', '—']],
    styles: { fontSize: 8 },
    headStyles: { fillColor: [37, 99, 235] },
  });

  doc.save(`${safeFileName(event.title)}-participants.pdf`);
}
