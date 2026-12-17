UPDATE "MembershipPlan"
SET "monthlyPrice" = 230000,
    "features" = jsonb_set(
      COALESCE("features", '{}'::jsonb),
      '{maxTaskRewardNaira}',
      '1000'::jsonb,
      true
    )
WHERE "name" = 'plus';

UPDATE "MembershipPlan"
SET "monthlyPrice" = 450000,
    "features" = jsonb_set(
      COALESCE("features", '{}'::jsonb),
      '{maxTaskRewardNaira}',
      'null'::jsonb,
      true
    )
WHERE "name" = 'pro';

UPDATE "MembershipPlan"
SET "features" = jsonb_set(
      COALESCE("features", '{}'::jsonb),
      '{maxTaskRewardNaira}',
      '300'::jsonb,
      true
    )
WHERE "name" = 'free';
