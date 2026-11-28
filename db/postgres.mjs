export function projectDatabase(pool) {
  function prepare(sql, values = []) {
    let next = 0;
    const statement = sql.replace(/\?/g, () => '$' + ++next);
    const query = (client = pool) => client.query(statement, values);
    return {
      bind: (...args) => prepare(sql, args),
      first: async () => (await query()).rows[0],
      all: async () => ({results:(await query()).rows}),
      run: async (client) => ({meta:{changes:(await query(client)).rowCount}})
    };
  }
  return {
    prepare,
    async batch(statements) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const results = [];
        for (const statement of statements) results.push(await statement.run(client));
        await client.query('COMMIT');
        return results;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    }
  };
}
