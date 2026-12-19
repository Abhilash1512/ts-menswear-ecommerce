BEGIN;
ALTER TABLE public.orders ADD COLUMN upi_reference text UNIQUE, ADD COLUMN payment_verified_at timestamptz;
CREATE FUNCTION public.place_upi(p_request uuid,p_customer jsonb,p_items jsonb,p_total numeric,p_consent boolean) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE o public.orders%ROWTYPE; c uuid; x record; v record; total numeric:=0; payload jsonb; lines jsonb:='[]';
BEGIN
payload:=jsonb_build_object('customer',p_customer,'items',p_items,'total',p_total,'consent',p_consent,'method','UPI');
PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request::text,0));
SELECT * INTO o FROM public.orders WHERE request_id=p_request;
IF FOUND THEN IF o.request_payload IS DISTINCT FROM payload THEN RAISE EXCEPTION 'Request ID already used'; END IF; RETURN jsonb_build_object('id',o.id,'number',o.order_number,'total',o.total_amount,'new',false); END IF;
INSERT INTO public.customers(name,phone,email,address,city,state,pincode) VALUES(p_customer->>'name',p_customer->>'phone',p_customer->>'email',p_customer->>'addr',p_customer->>'city',p_customer->>'state',p_customer->>'pin') RETURNING id INTO c;
INSERT INTO public.orders(customer_id,customer_name,customer_phone,delivery_address,total_amount,payment_method,order_status,whatsapp_consent,request_id,request_payload) VALUES(c,p_customer->>'name',p_customer->>'phone',concat_ws(', ',p_customer->>'addr',p_customer->>'city',p_customer->>'state',p_customer->>'pin'),0,'UPI','Pending',p_consent,p_request,payload) RETURNING * INTO o;
FOR x IN SELECT * FROM jsonb_to_recordset(p_items) AS i(id uuid,size text,colour text,qty integer) ORDER BY id,size,colour LOOP
IF x.qty IS NULL OR x.qty NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
SELECT pv.id,pv.stock,p.name,p.price INTO v FROM public.product_variants pv JOIN public.products p ON p.id=pv.product_id WHERE p.id=x.id AND p.is_active AND pv.size=x.size AND pv.colour=x.colour FOR UPDATE OF pv,p;
IF NOT FOUND OR v.stock<x.qty THEN RAISE EXCEPTION 'Selected variant unavailable or insufficient stock'; END IF;
UPDATE public.product_variants SET stock=stock-x.qty WHERE id=v.id;
INSERT INTO public.order_items(order_id,product_id,variant_id,product_name,size,colour,quantity,unit_price) VALUES(o.id,x.id,v.id,v.name,x.size,x.colour,x.qty,v.price);
total:=total+v.price*x.qty;
lines:=lines||jsonb_build_array(jsonb_build_object('name',v.name,'size',x.size,'colour',x.colour,'qty',x.qty));
END LOOP;
IF jsonb_array_length(p_items)=0 THEN RAISE EXCEPTION 'Empty cart'; END IF;
IF total<2999 THEN total:=total+99; END IF;
IF total IS DISTINCT FROM p_total THEN RAISE EXCEPTION 'Price changed; refresh your cart'; END IF;
UPDATE public.orders SET total_amount=total WHERE id=o.id;
RETURN jsonb_build_object('id',o.id,'number',o.order_number,'total',total,'new',true,'lines',lines);
END; $$;
REVOKE ALL ON FUNCTION public.place_upi(uuid,jsonb,jsonb,numeric,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.place_upi(uuid,jsonb,jsonb,numeric,boolean) TO service_role;
CREATE UNIQUE INDEX upi_paid_notification_once ON public.whatsapp_logs(order_id,recipient_type) WHERE message_type='upi_verified';
COMMIT;
