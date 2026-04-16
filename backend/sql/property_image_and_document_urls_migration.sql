-- Add persistent image URL support for property listings.
-- Compatible with MySQL versions that do not support "ADD COLUMN IF NOT EXISTS".
SET @column_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'properties'
    AND COLUMN_NAME = 'property_image'
);

SET @ddl := IF(
  @column_exists = 0,
  'ALTER TABLE properties ADD COLUMN property_image TEXT NULL',
  'SELECT ''property_image already exists'' AS message'
);

PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
