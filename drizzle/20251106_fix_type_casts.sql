-- Migration SQL pour corriger les conversions de types nécessitant USING
-- Cette migration est idempotente et peut être exécutée plusieurs fois

-- Fix credit_packages.active (text → boolean)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'credit_packages' 
    AND column_name = 'active' 
    AND data_type != 'boolean'
  ) THEN
    ALTER TABLE credit_packages 
    ALTER COLUMN active TYPE boolean 
    USING (CASE 
      WHEN active IN ('true', 't', '1', 'TRUE', 'True') THEN TRUE
      WHEN active IN ('false', 'f', '0', 'FALSE', 'False') THEN FALSE
      ELSE FALSE
    END);
  END IF;
END $$;

-- Fix partner_inventory.current_price (varchar/text → real)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'partner_inventory' 
    AND column_name = 'current_price' 
    AND data_type NOT IN ('real', 'double precision', 'numeric')
  ) THEN
    ALTER TABLE partner_inventory 
    ALTER COLUMN current_price TYPE real 
    USING NULLIF(current_price, '')::real;
  END IF;
END $$;

-- Fix price_recommendations.confidence (text → real)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'price_recommendations' 
    AND column_name = 'confidence' 
    AND data_type NOT IN ('real', 'double precision', 'numeric')
  ) THEN
    ALTER TABLE price_recommendations 
    ALTER COLUMN confidence TYPE real 
    USING NULLIF(confidence, '')::real;
  END IF;
END $$;

-- Fix price_recommendations.current_price (varchar/text → real)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'price_recommendations' 
    AND column_name = 'current_price' 
    AND data_type NOT IN ('real', 'double precision', 'numeric')
  ) THEN
    ALTER TABLE price_recommendations 
    ALTER COLUMN current_price TYPE real 
    USING NULLIF(current_price, '')::real;
  END IF;
END $$;

-- Fix price_recommendations.inventory_id (varchar → integer)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'price_recommendations' 
    AND column_name = 'inventory_id' 
    AND data_type NOT IN ('integer', 'bigint', 'smallint')
  ) THEN
    ALTER TABLE price_recommendations 
    ALTER COLUMN inventory_id TYPE integer 
    USING NULLIF(inventory_id, '')::integer;
  END IF;
END $$;

-- Fix price_recommendations.factors (boolean → jsonb)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'price_recommendations' 
    AND column_name = 'factors' 
    AND data_type = 'boolean'
  ) THEN
    ALTER TABLE price_recommendations 
    ALTER COLUMN factors TYPE jsonb 
    USING to_jsonb(factors);
  END IF;
END $$;

-- Fix price_recommendations.reasoning (jsonb → text)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'price_recommendations' 
    AND column_name = 'reasoning' 
    AND data_type = 'jsonb'
  ) THEN
    ALTER TABLE price_recommendations 
    ALTER COLUMN reasoning TYPE text 
    USING reasoning::text;
  END IF;
END $$;

-- Fix price_recommendations.recommendation_type (varchar(50) → text)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'price_recommendations' 
    AND column_name = 'recommendation_type' 
    AND data_type = 'character varying'
  ) THEN
    ALTER TABLE price_recommendations 
    ALTER COLUMN recommendation_type TYPE text;
  END IF;
END $$;

-- Fix credit_packages: rename amount → credits (si amount existe et credits n'existe pas)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'credit_packages' AND column_name = 'amount'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'credit_packages' AND column_name = 'credits'
  ) THEN
    ALTER TABLE credit_packages RENAME COLUMN amount TO credits;
  END IF;
  
  -- Si amount n'existe pas mais credits non plus, créer credits
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'credit_packages' AND column_name = 'amount'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'credit_packages' AND column_name = 'credits'
  ) THEN
    ALTER TABLE credit_packages ADD COLUMN credits integer NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Fix price_config_rules.is_active (varchar/text → boolean)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'price_config_rules' 
    AND column_name = 'is_active' 
    AND data_type != 'boolean'
  ) THEN
    ALTER TABLE price_config_rules 
    ALTER COLUMN is_active TYPE boolean 
    USING (CASE 
      WHEN is_active IN ('true', 't', '1', 'TRUE', 'True') THEN TRUE
      WHEN is_active IN ('false', 'f', '0', 'FALSE', 'False') THEN FALSE
      ELSE TRUE
    END);
  END IF;
END $$;

-- Fix component_inventory.is_active (varchar/text → boolean)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'component_inventory' 
    AND column_name = 'is_active' 
    AND data_type != 'boolean'
  ) THEN
    ALTER TABLE component_inventory 
    ALTER COLUMN is_active TYPE boolean 
    USING (CASE 
      WHEN is_active IN ('true', 't', '1', 'TRUE', 'True') THEN TRUE
      WHEN is_active IN ('false', 'f', '0', 'FALSE', 'False') THEN FALSE
      ELSE TRUE
    END);
  END IF;
END $$;

-- Fix component_inventory.is_recycled (varchar/text → boolean)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'component_inventory' 
    AND column_name = 'is_recycled' 
    AND data_type != 'boolean'
  ) THEN
    ALTER TABLE component_inventory 
    ALTER COLUMN is_recycled TYPE boolean 
    USING (CASE 
      WHEN is_recycled IN ('true', 't', '1', 'TRUE', 'True') THEN TRUE
      WHEN is_recycled IN ('false', 'f', '0', 'FALSE', 'False') THEN FALSE
      ELSE FALSE
    END);
  END IF;
END $$;

-- Fix prompt_configs.is_active (varchar/text → boolean)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'prompt_configs' 
    AND column_name = 'is_active' 
    AND data_type != 'boolean'
  ) THEN
    ALTER TABLE prompt_configs 
    ALTER COLUMN is_active TYPE boolean 
    USING (CASE 
      WHEN is_active IN ('true', 't', '1', 'TRUE', 'True') THEN TRUE
      WHEN is_active IN ('false', 'f', '0', 'FALSE', 'False') THEN FALSE
      ELSE FALSE
    END);
  END IF;
END $$;
