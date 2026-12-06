-- Guest checkout can upload payment screenshots; admins read via signed URLs (bucket stays private).

drop policy if exists payment_proofs_anon_insert on storage.objects;
create policy payment_proofs_anon_insert on storage.objects
  for insert to anon
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = 'orders'
  );