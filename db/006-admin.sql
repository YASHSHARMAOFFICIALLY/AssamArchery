-- Who changed what. The subject is kept as text, so the record outlives what it describes.
create table activity (
  id bigint generated always as identity primary key,
  user_id uuid references users (id) on delete set null,
  action text not null,
  subject text not null,
  created_at timestamptz not null default now()
);
create index activity_newest on activity (created_at desc);

-- The committee and the office address used to be in the code. Admins can now change them.
insert into content (kind, answers)
select 'person', jsonb_strip_nulls(jsonb_build_object(
  'name', name, 'post', post, 'role', nullif(role, ''), 'position', position::text
))
from (values
  ('Shri G. P. Singh, IPS', 'President', '', 1),
  ('Shri Jayanta Boro', 'General Secretary', '', 1),
  ('Shri Lohit Das', 'Treasurer', '', 1),
  ('Shri Dhruba Mahanta', 'Vice-President', 'Principal Press Secretary to CM', 1),
  ('Shri L. P. Singh', 'Vice-President', '', 2),
  ('Shri Mrigesh Narayan Baruah, ACS', 'Vice-President', '', 3),
  ('Shri Prasanta Protim Kathkotia, ACS', 'Vice-President', '', 4),
  ('Shri Shankar Basumatary', 'Vice-President', 'Dean, LNIPE', 5),
  ('Shri Nabajyoti Basumatary', 'Vice-President', '', 6),
  ('Shri Sanjib Das', 'Vice-President', '', 7),
  ('Shri Mridul Kr. Medhi', 'Vice-President', '', 8),
  ('Dr. Bandana Chowdhury', 'Vice-President', '', 9),
  ('Shri Apurba Kr. Saikia', 'Vice-President', '', 10),
  ('Shri Hemanta Kr. Gogoi', 'Vice-President', '', 11),
  ('Kabir Ranjan Brahma', 'Vice-President', '', 12),
  ('Shri Rajibuddin Ahmed', 'Joint Secretary', '', 1),
  ('Mir Alfarid Murtaza', 'Joint Secretary', '', 2),
  ('Shri Chandan Bhattacharyya', 'Joint Secretary', '', 3),
  ('Chitra Ranjan Gogoi', 'Joint Secretary', '', 4),
  ('Madhusmita Hazarika', 'Joint Secretary', '', 5),
  ('Kiranjay Basumatary', 'Joint Secretary', '', 6),
  ('Smt. Usharani Sonowal Boruah', 'Assistant Secretary', '', 1),
  ('Sukumar Basumatary', 'Assistant Secretary', '', 2),
  ('Ajoy Rabha', 'Assistant Secretary', '', 3),
  ('Bhabesh Daimary', 'Assistant Secretary', '', 4),
  ('Rupamjit Saharia', 'Assistant Secretary', '', 5),
  ('Parikshit Saikia', 'Assistant Secretary', '', 6),
  ('Pabitra Ladur', 'Assistant Secretary', '', 7),
  ('Raju Pegu', 'Assistant Secretary', '', 8),
  ('Pabitra Margherita', 'Executive Member', 'MP, Rajya Sabha', 1),
  ('Ritu Baran Sarmah', 'Executive Member', 'Vice-Chairman, AMTRON', 2),
  ('Pronob Jit Kakoty, ACS', 'Executive Member', '', 3),
  ('Monoj Pathak', 'Executive Member', '', 4),
  ('Protiva Boro', 'Executive Member', '', 5),
  ('Ganesh Ranghang', 'Executive Member', '', 6)
) as people (name, post, role, position);

insert into content (kind, answers) values ('contact', jsonb_build_object(
  'address', 'Nehru Stadium, Ulubari, Guwahati - 781007',
  'email', 'archeryassociationofassam@gmail.com'
));
