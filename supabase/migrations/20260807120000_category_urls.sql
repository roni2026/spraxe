-- Old URLs remain available via permanent redirects in next.config.js.
-- Match IDs and original slugs so later administrator edits are preserved.
begin;
update public.categories as c set slug = aliases.new_slug
from (values
  ('3b63a8ac-97d6-4139-8360-ad6f56bf96d0'::uuid, 'women-s-fashion', 'womens-fashion'),
  ('274e05b4-fa8f-4ee5-b08f-45f516707d27'::uuid, 'man-s-fashion', 'mans-fashion'),
  ('531471a3-4b36-44f9-8518-328b9d268928'::uuid, 'books-stationery', 'laptop-computer-accessories'),
  ('9ed4f2da-9a78-4b46-a4de-9c8a2f6b7913'::uuid, 'fashion', 'headphone'),
  ('a45def76-0498-4f2f-b405-c07e24833efb'::uuid, 'home-kitchen', 'home-appliances'),
  ('a2a93514-5521-49d6-8e44-f660eb23954d'::uuid, 'homedecor', 'home-decor-textile'),
  ('45a02b4a-a15e-40ed-a35d-001a5b36f3ee'::uuid, 'electronics', 'gadgets')
) as aliases(id, old_slug, new_slug)
where c.id = aliases.id and c.slug = aliases.old_slug;
commit;
