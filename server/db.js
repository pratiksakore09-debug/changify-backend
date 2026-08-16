const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const db = {
  prepare: (sql) => {
    // Replace ? with $1, $2, etc.
    let paramCount = 1;
    const pgSql = sql.replace(/\?/g, () => `$${paramCount++}`);
    
    return {
      get: async (...args) => {
        const res = await pool.query(pgSql, args);
        return res.rows[0];
      },
      all: async (...args) => {
        const res = await pool.query(pgSql, args);
        return res.rows;
      },
      run: async (...args) => {
        // Automatically inject RETURNING id if it's an INSERT statement without it
        let queryToRun = pgSql;
        if (pgSql.trim().toUpperCase().startsWith('INSERT') && !pgSql.toUpperCase().includes('RETURNING ID')) {
            queryToRun = pgSql.replace(/;?\s*$/, ' RETURNING id');
        }
        
        try {
            const res = await pool.query(queryToRun, args);
            return { changes: res.rowCount, lastInsertRowid: res.rows[0]?.id };
        } catch (e) {
            console.error('DB Run Error:', e.message, queryToRun, args);
            throw e;
        }
      }
    };
  }
};

module.exports = db;
