ALTER TABLE public.delivery_evidence ADD COLUMN evidence_kind text NOT NULL DEFAULT 'delivery' CHECK (evidence_kind IN ('receipt', 'delivery'));
CREATE OR REPLACE FUNCTION public.set_account_role(_user_id uuid, _role public.app_role) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_super_admin(auth.uid()) THEN RAISE EXCEPTION 'Only Super Admin can assign roles' USING ERRCODE='42501'; END IF;
  IF _role IS NULL OR _role NOT IN ('admin','member') THEN RAISE EXCEPTION 'Choose Admin (Team Leader) or Ordinary User'; END IF;
  PERFORM 1 FROM public.profiles WHERE id=_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
  IF _user_id=auth.uid() OR public.is_super_admin(_user_id) THEN RAISE EXCEPTION 'Super Admin accounts cannot be changed here' USING ERRCODE='42501'; END IF;
  DELETE FROM public.user_roles WHERE user_id=_user_id AND role IN ('admin','member');
  INSERT INTO public.user_roles(user_id,role) VALUES(_user_id,_role);
END;
$$;
REVOKE ALL ON FUNCTION public.set_account_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_account_role(uuid, public.app_role) TO authenticated;
COMMENT ON COLUMN public.delivery_evidence.evidence_kind IS 'receipt proves order received; delivery proves fulfilment';