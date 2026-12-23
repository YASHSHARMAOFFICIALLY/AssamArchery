import type { CommitteeGroup } from "@/lib/types";

// From the association's "Executive Members" list, received 23 Dec 2026.
// Phone numbers in that list are private: do not add them here.
export const officeBearers: CommitteeGroup[] = [
  { post: "President", members: [{ name: "Shri G. P. Singh, IPS" }] },
  { post: "General Secretary", members: [{ name: "Shri Jayanta Boro" }] },
  { post: "Treasurer", members: [{ name: "Shri Lohit Das" }] },
  {
    post: "Vice-Presidents",
    members: [
      { name: "Shri Dhruba Mahanta", role: "Principal Press Secretary to CM" },
      { name: "Shri L. P. Singh" },
      { name: "Shri Mrigesh Narayan Baruah, ACS" },
      { name: "Shri Prasanta Protim Kathkotia, ACS" },
      { name: "Shri Shankar Basumatary", role: "Dean, LNIPE" },
      { name: "Shri Nabajyoti Basumatary" },
      { name: "Shri Sanjib Das" },
      { name: "Shri Mridul Kr. Medhi" },
      { name: "Dr. Bandana Chowdhury" },
      { name: "Shri Apurba Kr. Saikia" },
      { name: "Shri Hemanta Kr. Gogoi" },
      { name: "Kabir Ranjan Brahma" },
    ],
  },
  {
    post: "Joint Secretaries",
    members: [
      { name: "Shri Rajibuddin Ahmed" },
      { name: "Mir Alfarid Murtaza" },
      { name: "Shri Chandan Bhattacharyya" },
      { name: "Chitra Ranjan Gogoi" },
      { name: "Madhusmita Hazarika" },
      { name: "Kiranjay Basumatary" },
    ],
  },
  {
    post: "Assistant Secretaries",
    members: [
      { name: "Smt. Usharani Sonowal Boruah" },
      { name: "Sukumar Basumatary" },
      { name: "Ajoy Rabha" },
      { name: "Bhabesh Daimary" },
      { name: "Rupamjit Saharia" },
      { name: "Parikshit Saikia" },
      // TODO(client): this row has a pen mark on the printed list. Confirm it stays.
      { name: "Pabitra Ladur" },
      { name: "Raju Pegu" },
    ],
  },
];

export const executiveMembers: CommitteeGroup[] = [
  {
    post: "Executive Members",
    members: [
      { name: "Pabitra Margherita", role: "MP, Rajya Sabha" },
      { name: "Ritu Baran Sarmah", role: "Vice-Chairman, AMTRON" },
      { name: "Pronob Jit Kakoty, ACS" },
      { name: "Monoj Pathak" },
      { name: "Protiva Boro" },
      { name: "Ganesh Ranghang" },
    ],
  },
];
