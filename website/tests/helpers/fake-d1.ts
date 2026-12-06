export type FakeRow = Record<string, any>;

function normalize(sql: string): string {
  return sql.replace(/\s+/g, ' ').trim();
}

class FakeStatement {
  private args: unknown[] = [];

  constructor(
    private readonly db: FakeD1,
    private readonly sql: string
  ) {}

  bind(...args: unknown[]): this {
    this.args = args;
    return this;
  }

  async run(): Promise<{ success: true; meta: Record<string, never> }> {
    const sql = normalize(this.sql);
    const tables = this.db.tables;

    if (sql.startsWith('INSERT INTO login_tokens')) {
      const [id, email, token_hash, expires_at] = this.args;
      tables.login_tokens.push({ id, email, token_hash, expires_at, used_at: null });
      return { success: true, meta: {} };
    }

    if (sql.startsWith('UPDATE login_tokens SET used_at')) {
      const [used_at, id] = this.args;
      const row = tables.login_tokens.find((r) => r.id === id);
      if (row) row.used_at = used_at;
      return { success: true, meta: {} };
    }

    if (sql.startsWith('INSERT INTO sessions')) {
      const [id, user_id, expires_at] = this.args;
      tables.sessions.push({ id, user_id, expires_at });
      return { success: true, meta: {} };
    }

    if (sql.startsWith('DELETE FROM sessions')) {
      const [id] = this.args;
      tables.sessions = tables.sessions.filter((r) => r.id !== id);
      return { success: true, meta: {} };
    }

    throw new Error(`FakeD1.run: unsupported SQL: ${sql}`);
  }

  async first<T>(): Promise<T | null> {
    const sql = normalize(this.sql);
    const tables = this.db.tables;

    if (sql.includes('FROM login_tokens WHERE token_hash')) {
      const [hash] = this.args;
      return (tables.login_tokens.find((r) => r.token_hash === hash) ?? null) as T | null;
    }

    if (sql.includes('FROM sessions s') && sql.includes('JOIN users u')) {
      const [id, timestamp] = this.args;
      const session = tables.sessions.find(
        (r) => r.id === id && (r.expires_at as number) > (timestamp as number)
      );
      if (!session) return null;
      return (tables.users.find((r) => r.id === session.user_id) ?? null) as T | null;
    }

    throw new Error(`FakeD1.first: unsupported SQL: ${sql}`);
  }

  async all<T>(): Promise<{ results: T[]; success: true; meta: Record<string, never> }> {
    return { results: [], success: true, meta: {} };
  }
}

export class FakeD1 {
  tables: Record<'users' | 'sessions' | 'login_tokens', FakeRow[]> = {
    users: [],
    sessions: [],
    login_tokens: [],
  };

  prepare(sql: string): FakeStatement {
    return new FakeStatement(this, sql);
  }

  seedUser(user: FakeRow): void {
    this.tables.users.push(user);
  }
}
