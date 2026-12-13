begin;

create table public.supplements (
  sort_order integer primary key,
  name text not null unique,
  timing text not null check (timing in ('Morning', 'Evening', 'Flexible')),
  icon text not null,
  color text not null,
  category text not null,
  blurb text not null,
  timing_notes text not null,
  caution text not null,
  source text not null check (source like 'https://%'),
  goals text[] not null default '{}',
  reason text not null default ''
);

alter table public.supplements enable row level security;
revoke all on table public.supplements from public, anon, authenticated;
grant select on table public.supplements to anon, authenticated;
create policy "Visitors can read the supplement catalog"
  on public.supplements for select to anon, authenticated using (true);

insert into public.supplements
  (sort_order, name, timing, icon, color, category, blurb, timing_notes, caution, source, goals, reason)
values
  (1, 'Vitamin D', 'Morning', 'sun', 'peach', 'Vitamin', 'Helps your body absorb calcium and supports bone health.', 'Breakfast is a convenient option if it contains some fat, which helps absorption. Another meal with fat works too.', 'Check the amount in any multivitamin before adding more. Excess vitamin D can be harmful.', 'https://ods.od.nih.gov/factsheets/VitaminD-Consumer/', array['immune'], 'Vitamin D plays a role in normal immune function. Breakfast with some fat is one timing option.'),
  (2, 'Magnesium', 'Flexible', 'sparkles', 'lilac', 'Mineral', 'Supports normal muscle and nerve function.', 'Choose a time you can stick with. Ask a pharmacist about spacing it from your medicines.', 'Supplemental magnesium can cause diarrhea and can interfere with some antibiotics. Ask a clinician first if you have kidney disease.', 'https://ods.od.nih.gov/factsheets/Magnesium-Consumer/', array['muscles'], 'Magnesium plays a role in normal muscle and nerve function.'),
  (3, 'Omega-3', 'Flexible', 'drop', 'green', 'Fatty acid', 'Provides fats found in fish, seafood, and some algae oils.', 'Follow the product directions. A regular meal can make it easier to remember.', 'Ask a clinician before taking high-dose omega-3s, especially if you use anticoagulants.', 'https://ods.od.nih.gov/factsheets/Omega3FattyAcids-Consumer/', '{}', ''),
  (4, 'Vitamin B12', 'Flexible', 'bolt', 'blue', 'Vitamin', 'Supports healthy blood cells and normal nerve function.', 'Pick a consistent time and follow the product directions.', 'Persistent fatigue can have many causes. A healthcare professional can help determine whether B12 testing is appropriate.', 'https://ods.od.nih.gov/factsheets/VitaminB12-Consumer/', array['energy'], 'Low B12 can contribute to fatigue. Extra B12 offers no energy benefit when your intake is already adequate.'),
  (5, 'Melatonin', 'Evening', 'moon', 'lilac', 'Hormone', 'Involved in the body’s sleep–wake cycle.', 'Timing depends on the sleep issue. Ask a clinician or pharmacist about whether and when to use it.', 'It can cause drowsiness and interact with medicines. Evidence for long-term use and chronic insomnia is limited.', 'https://www.nccih.nih.gov/health/melatonin-what-you-need-to-know', array['sleep'], 'Melatonin is involved in sleep timing. Its suitability depends on the sleep issue.'),
  (6, 'Vitamin C', 'Flexible', 'shield', 'pink', 'Vitamin', 'Supports immune function and helps the body make collagen.', 'Follow the product directions and choose a convenient time.', 'High intakes can cause digestive upset. Discuss supplements with your care team if you’re receiving cancer treatment.', 'https://ods.od.nih.gov/factsheets/VitaminC-Consumer/', array['immune'], 'Vitamin C contributes to normal immune function.'),
  (7, 'Calcium', 'Flexible', 'shield', 'peach', 'Mineral', 'Helps build and maintain bones and teeth.', 'Take calcium carbonate with food. Calcium citrate can be taken with or without food.', 'Consider calcium from food first. Calcium supplements can interfere with medicines such as levothyroxine.', 'https://ods.od.nih.gov/factsheets/Calcium-Consumer/', '{}', ''),
  (8, 'Iron', 'Flexible', 'drop', 'pink', 'Mineral', 'Helps red blood cells carry oxygen around the body.', 'Follow your clinician’s directions if iron was recommended. Calcium may interfere with absorption.', 'Check with a clinician before starting iron. Too much iron can be harmful, especially to children.', 'https://ods.od.nih.gov/factsheets/Iron-Consumer/', '{}', '');

revoke insert (supplement, details) on table public.supplement_suggestions from anon;
drop policy if exists "Visitors can submit supplement suggestions" on public.supplement_suggestions;

commit;
