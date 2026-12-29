import { RuleTester } from 'eslint'
import nextTs from 'eslint-config-next/typescript'
import { describe, it } from 'vitest'
import rule from './no-unchecked-supabase-error.mjs'

RuleTester.describe = describe
RuleTester.it = it

const { parser } = nextTs.find((config) => config.languageOptions?.parser).languageOptions
const tester = new RuleTester({ languageOptions: { parser } })

const inAsync = (body) => `async function run() { ${body} }`
const one = [{ messageId: 'unchecked' }]

tester.run('no-unchecked-supabase-error', rule, {
  valid: [
    "const { data, error } = await supabase.from('a').select()",
    "const { error: saveError } = await supabase.from('a').upsert(row)",
    'const { data, ...rest } = await supabase.auth.getUser(); use(rest)',
    "const result = await supabase.from('a').select(); if (result.error) fail()",
    "const result = await supabase.from('a').select(); const { error } = result",
    "const result = await supabase.from('a').select(); return result",
    "return await supabase.rpc('f')",
    "return supabase.from('a').select()",
    "if ((await supabase.from('a').insert(row)).error) fail()",
    "await supabase.from('a').insert(row).throwOnError()",
    "const [a, b] = await Promise.all([supabase.from('a').select(), supabase.from('b').select()]); if (a.error || b.error) fail()",
    "const [{ error }, other] = await Promise.all([supabase.from('a').select(), fetch('/x')])",
    "const events = supabase.from('events'); const { error } = await (id ? events.update(row) : events.insert(row))",
    // Not Supabase
    'const list = await Array.from(items)',
    'await Array.from(items, load)',
    'await Buffer.from(text)',
    'await cache.delete(key)',
    'await Promise.all([fetch(a), fetch(b)])',
    'const { data } = await response.json()',
  ].map(inAsync),

  invalid: [
    "await supabase.from('a').upsert(row)",
    'await supabase.auth.signOut()',
    "await supabase.rpc('f')",
    "await db.from('a').insert(row)",
    "await supabaseAdmin.storage.from('b').remove(paths)",
    "const { data } = await supabase.from('a').select().eq('id', id).maybeSingle()",
    'const { data: { user } } = await supabase.auth.getUser()',
    "const rows = (await supabase.from('a').select()).data",
    "const result = await supabase.from('a').select(); use(result.data)",
    "const result = await supabase.from('a').select()",
    "let data; ({ data } = await supabase.from('a').select())",
    // Clients under other names
    'const client = createClient(url, key); await client.auth.getSession()',
    "await store.from('a').delete().eq('id', id)",
    "await api!.rpc('f')",
    // Builders held in variables
    "const events = supabase.from('events'); await events.insert(row)",
    "let query = supabase.from('a').select(); await query",
    "const events = supabase.from('events'); await (id ? events.update(row) : events.insert(row))",
    // Promise.all
    "const [{ data }, b] = await Promise.all([supabase.from('a').select(), supabase.from('b').select()]); if (b.error) fail()",
    "const [a] = await Promise.all([supabase.from('a').select(), supabase.from('b').select()]); if (a.error) fail()",
    "const [a] = await Promise.all([supabase.from('a').select()]); use(a.data)",
  ]
    .map((body) => ({ code: inAsync(body), errors: one }))
    .concat({
      code: inAsync("await Promise.all([supabase.from('a').upsert(x), supabase.from('b').upsert(y)])"),
      errors: [...one, ...one],
    }),
})
