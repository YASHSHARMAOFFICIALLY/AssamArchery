import type { DocumentItem } from "@/lib/types";

export const documentCategories = [
  "Circulars",
  "Forms",
  "Elections",
  "Tenders",
  "Recruitment",
  "Others",
];

// CLIENT CONTENT: put real PDFs in public/files and point "file" to them.
const samplePdf = "/files/sample-document.pdf";

export const documents: DocumentItem[] = [
  { title: "Sample: Tentative list for state selection trial", category: "Circulars", file: samplePdf },
  { title: "Sample: Entry list for the State Archery Championship", category: "Circulars", file: samplePdf },
  { title: "Sample: Tentative competition schedule", category: "Circulars", file: samplePdf },
  { title: "Sample: Notice on category-wise entries", category: "Circulars", file: samplePdf },
  { title: "Sample: Alert about fraudulent activities", category: "Circulars", file: samplePdf },
  { title: "Sample: Revised dates for the junior trial", category: "Circulars", file: samplePdf },
  { title: "Sample: Notice to all district associations", category: "Circulars", file: samplePdf },
  { title: "Sample: Archer registration form", category: "Forms", file: samplePdf },
  { title: "Sample: District association affiliation form", category: "Forms", file: samplePdf },
  { title: "Sample: Election notification", category: "Elections", file: samplePdf },
  { title: "Sample: Tender for archery equipment", category: "Tenders", file: samplePdf },
  { title: "Sample: Vacancy notice for coaches", category: "Recruitment", file: samplePdf },
];
