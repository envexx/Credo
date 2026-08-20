CREATE FUNCTION proofpay_guard_pay_item_mutation() RETURNS trigger AS $$
DECLARE
  parent_status "PayRunStatus";
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT status INTO parent_status FROM "PayRun" WHERE id = NEW."payRunId" FOR UPDATE;
    IF parent_status IS DISTINCT FROM 'DRAFT' THEN
      RAISE EXCEPTION 'Pay items are frozen after DRAFT';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    SELECT status INTO parent_status FROM "PayRun" WHERE id = OLD."payRunId" FOR UPDATE;
    IF parent_status IS NULL THEN
      RETURN OLD;
    END IF;
    IF parent_status <> 'DRAFT' THEN
      RAISE EXCEPTION 'Pay items are frozen after DRAFT';
    END IF;
    RETURN OLD;
  END IF;

  PERFORM id
  FROM "PayRun"
  WHERE id IN (OLD."payRunId", NEW."payRunId")
  ORDER BY id
  FOR UPDATE;

  IF OLD."payRunId" = NEW."payRunId"
     AND ROW(OLD."organizationId", OLD."counterpartyId", OLD.receiver, OLD."amountAtomic", OLD.position)
         IS NOT DISTINCT FROM
         ROW(NEW."organizationId", NEW."counterpartyId", NEW.receiver, NEW."amountAtomic", NEW.position)
     AND OLD.status = 'UNPAID'
     AND NEW.status = 'SETTLED'
     AND EXISTS (SELECT 1 FROM "PayRun" WHERE id = NEW."payRunId" AND status = 'SETTLED')
     AND EXISTS (SELECT 1 FROM "Settlement" WHERE "payRunId" = NEW."payRunId") THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM "PayRun" WHERE id = OLD."payRunId" AND status = 'DRAFT')
     OR NOT EXISTS (SELECT 1 FROM "PayRun" WHERE id = NEW."payRunId" AND status = 'DRAFT') THEN
    RAISE EXCEPTION 'Pay items are frozen after DRAFT';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "PayItem_draft_only"
BEFORE INSERT OR UPDATE OR DELETE ON "PayItem"
FOR EACH ROW EXECUTE FUNCTION proofpay_guard_pay_item_mutation();
