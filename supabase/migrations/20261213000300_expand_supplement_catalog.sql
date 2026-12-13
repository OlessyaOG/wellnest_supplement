insert into public.supplements
  (sort_order, name, timing, icon, color, category, blurb, timing_notes, caution, source)
select sort_order, name, 'Flexible', icon, color, category, blurb, timing_notes, caution,
  'https://ods.od.nih.gov/factsheets/' || fact_sheet || '-Consumer/'
from (values
  (9, 'Zinc', 'shield', 'green', 'Mineral', 'Supports normal immune function and wound healing.', 'Ask a pharmacist about spacing zinc from certain antibiotics.', 'High intakes over time can lower copper levels.', 'Zinc'),
  (10, 'Folate (Vitamin B9)', 'sprout', 'green', 'Vitamin', 'Helps the body make DNA and supports normal cell division.', 'Follow the label or any schedule provided by your care team.', 'High amounts of folic acid can hide signs of a vitamin B12 deficiency.', 'Folate'),
  (11, 'Iodine', 'drop', 'blue', 'Mineral', 'Helps the thyroid make hormones.', 'If iodine was recommended, follow the product directions or your care team’s schedule.', 'Too much iodine can affect thyroid function. Check with your care team if you have thyroid disease.', 'Iodine'),
  (12, 'Selenium', 'sparkles', 'peach', 'Mineral', 'Supports thyroid function and helps protect cells from damage.', 'Follow the label and check whether your multivitamin already contains selenium.', 'Excess selenium can cause hair loss and brittle nails.', 'Selenium'),
  (13, 'Vitamin A', 'sun', 'peach', 'Vitamin', 'Supports healthy vision and normal immune function.', 'Follow the product directions if a supplement is appropriate for you.', 'High amounts of preformed vitamin A can be harmful, especially during pregnancy.', 'VitaminA'),
  (14, 'Vitamin K', 'shield', 'green', 'Vitamin', 'Helps your blood clot normally and supports bone health.', 'If you take warfarin, ask your care team before changing your vitamin K intake.', 'Sudden changes in vitamin K intake can affect how warfarin works.', 'VitaminK'),
  (15, 'Vitamin E', 'drop', 'pink', 'Vitamin', 'Acts as an antioxidant that helps protect cells from damage.', 'Follow the label if a supplement is appropriate for you.', 'High-dose supplements can increase bleeding risk, especially with medicines that affect clotting.', 'VitaminE'),
  (16, 'Riboflavin (Vitamin B2)', 'bolt', 'blue', 'Vitamin', 'Helps your body turn food into energy.', 'Follow the directions on the product label.', 'Check for overlap if you already take a multivitamin or B-complex supplement.', 'riboflavin')
) as additions(sort_order, name, icon, color, category, blurb, timing_notes, caution, fact_sheet)
on conflict do nothing;
