-- The 15 default categories from the spec, in order.
insert into family_expenses.categories (name, color, icon, sort_order) values
  ('Food and Groceries',               '#16a34a', 'shopping-basket', 1),
  ('Transportation and Fuel',          '#2563eb', 'fuel',            2),
  ('Electricity',                      '#ca8a04', 'zap',             3),
  ('Water Bills',                      '#0891b2', 'droplets',        4),
  ('Internet and Airtime',             '#7c3aed', 'wifi',            5),
  ('Rent and Accommodation',           '#b45309', 'house',           6),
  ('School Fees and Education',        '#4f46e5', 'graduation-cap',  7),
  ('Healthcare and Medical Expenses',  '#dc2626', 'heart-pulse',     8),
  ('Clothing and Personal Care',       '#db2777', 'shirt',           9),
  ('Household Items',                  '#0d9488', 'sofa',           10),
  ('Family Support',                   '#ea580c', 'hand-heart',     11),
  ('Entertainment and Recreation',     '#c026d3', 'party-popper',   12),
  ('Church and Donations',             '#9333ea', 'church',         13),
  ('Repairs and Maintenance',          '#475569', 'wrench',         14),
  ('Other Expenses',                   '#78716c', 'circle-ellipsis',15)
on conflict do nothing;
