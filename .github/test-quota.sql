-- Use only in a disposable CI database.
begin;
set local role service_role;
do $$
begin
  assert public.beatle_admit(repeat('a',64),repeat('1',64)) = 0;
  assert public.beatle_admit(repeat('a',64),repeat('1',64)) = -1;
  assert public.beatle_admit(repeat('b',64),repeat('1',64)) between 1 and 250;
end;
$$;
reset role;
do $$
begin
  assert not has_function_privilege('anon', 'public.beatle_admit(text,text)', 'EXECUTE');
  assert not has_function_privilege('authenticated', 'public.beatle_admit(text,text)', 'EXECUTE');
  update beatle_private.starts set admitted = admitted - interval '5 minutes';
  assert public.beatle_admit(repeat('b',64),repeat('1',64)) = 0;
  update beatle_private.starts set admitted = admitted - interval '5 minutes';
  assert public.beatle_admit(repeat('c',64),repeat('1',64)) > 80000;
  for i in 3..5 loop
    assert public.beatle_admit(repeat(i::text,64),repeat(i::text,64)) = 0;
    update beatle_private.starts set admitted = admitted - interval '5 minutes';
  end loop;
  assert public.beatle_admit(repeat('6',64),repeat('6',64)) > 80000;
  update beatle_private.starts set admitted = admitted - interval '24 hours';
  assert public.beatle_admit(repeat('6',64),repeat('6',64)) = 0;
  assert public.beatle_admit(repeat('a',64),repeat('1',64)) = -1;
  assert (select count(visitor) from beatle_private.starts) = 1;
end;
$$;
rollback;
