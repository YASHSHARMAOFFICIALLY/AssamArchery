import type { DocumentItem } from "@/lib/types";
import { showSamples } from "@/lib/constants";

// A document may also be a photo. An existing one keeps a sample file out of the real website.
const sampleFile = "/images/news/news-1.jpg";

const sampleDocuments: DocumentItem[] = [
  { title: "Sample: Tentative list for state selection trial", category: "Circulars", file: sampleFile },
  { title: "Sample: Entry list for the State Archery Championship", category: "Circulars", file: sampleFile },
  { title: "Sample: Tentative competition schedule", category: "Circulars", file: sampleFile },
  { title: "Sample: Notice on category-wise entries", category: "Circulars", file: sampleFile },
  { title: "Sample: Alert about fraudulent activities", category: "Circulars", file: sampleFile },
  { title: "Sample: Revised dates for the junior trial", category: "Circulars", file: sampleFile },
  { title: "Sample: Notice to all district associations", category: "Circulars", file: sampleFile },
  { title: "Sample: Archer registration form", category: "Forms", file: sampleFile },
  { title: "Sample: District association affiliation form", category: "Forms", file: sampleFile },
  { title: "Sample: Election notification", category: "Elections", file: sampleFile },
  { title: "Sample: Tender for archery equipment", category: "Tenders", file: sampleFile },
  { title: "Sample: Vacancy notice for coaches", category: "Recruitment", file: sampleFile },
];

// CLIENT CONTENT: put PDFs in public/files and list them here.
const realDocuments: DocumentItem[] = [];

export const documents = showSamples ? sampleDocuments : realDocuments;
