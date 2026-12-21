ALTER TABLE cms.entries ADD COLUMN core_application_code text
  CHECK (core_application_code IS NULL OR (collection = 'saas' AND core_application_code <> ''));
CREATE UNIQUE INDEX entries_core_application ON cms.entries (organization, core_application_code)
  WHERE collection = 'saas' AND core_application_code IS NOT NULL;
