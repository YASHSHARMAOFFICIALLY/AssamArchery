-- Full registration details, documents, member numbers and district approval.
create sequence member_numbers;

alter table user_roles
  -- Answers from the registration form. The fields are listed in src/lib/registration.ts.
  add column details jsonb not null default '{}',
  -- Uploaded documents: { field: { key, type } }. The files themselves are in private storage.
  add column files jsonb not null default '{}',
  add column member_id text unique;

insert into district_associations (name) values
  ('Bajali'), ('Baksa'), ('Barpeta'), ('Biswanath'), ('Bongaigaon'), ('Cachar'), ('Charaideo'),
  ('Chirang'), ('Darrang'), ('Dhemaji'), ('Dhubri'), ('Dibrugarh'), ('Dima Hasao'), ('Goalpara'),
  ('Golaghat'), ('Hailakandi'), ('Hojai'), ('Jorhat'), ('Kamrup'), ('Kamrup Metropolitan'),
  ('Karbi Anglong'), ('Kokrajhar'), ('Lakhimpur'), ('Majuli'), ('Morigaon'), ('Nagaon'), ('Nalbari'),
  ('Sivasagar'), ('Sonitpur'), ('South Salmara-Mankachar'), ('Sribhumi'), ('Tamulpur'), ('Tinsukia'),
  ('Udalguri'), ('West Karbi Anglong')
on conflict (name) do nothing;
