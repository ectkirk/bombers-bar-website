export class QueryBuilder {
  private conditions: string[] = [];
  private values: unknown[] = [];
  private paramIndex: number;

  constructor(startIndex = 1) {
    this.paramIndex = startIndex;
  }

  addRaw(sql: string): this {
    this.conditions.push(sql);
    return this;
  }

  addEquals(field: string, value: unknown): this {
    this.conditions.push(`${field} = $${this.paramIndex++}`);
    this.values.push(value);
    return this;
  }

  addILike(fields: string[], value: string): this {
    const searchTerm = `%${value.trim()}%`;
    const clauses = fields.map((f) => `${f} ILIKE $${this.paramIndex}`);
    this.conditions.push(`(${clauses.join(' OR ')})`);
    this.values.push(searchTerm);
    this.paramIndex++;
    return this;
  }

  build(): { whereClause: string; values: unknown[]; nextIndex: number } {
    const whereClause =
      this.conditions.length > 0 ? `WHERE ${this.conditions.join(' AND ')}` : '';
    return { whereClause, values: this.values, nextIndex: this.paramIndex };
  }
}
