## Design

Keep the turn start timestamp distinct from its last action timestamp. Record elapsed server time with the turn log so game results stay the same after refresh or restart. Treat timing fields as optional for existing snapshots. Scan completed turns in log order, replacing a candidate only when a strictly faster or slower eligible duration appears.
