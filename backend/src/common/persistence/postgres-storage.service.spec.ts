import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import { PostgresStorageService } from './postgres-storage.service';

const mockPoolInstance = {
  query: jest.fn(),
  on: jest.fn(),
  end: jest.fn(),
};

jest.mock('pg', () => ({
  Pool: jest.fn(() => mockPoolInstance),
}));

function makeConfig(values: Record<string, string | undefined>): ConfigService {
  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

describe('PostgresStorageService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPoolInstance.query.mockResolvedValue({ rows: [] });
    mockPoolInstance.end.mockResolvedValue(undefined);
  });

  it('does not initialize a pool when DB_DRIVER=json', async () => {
    const service = new PostgresStorageService(makeConfig({ DB_DRIVER: 'json' }));
    await service.onModuleInit();
    await service.onModuleDestroy();

    expect(Pool).not.toHaveBeenCalled();
    expect(mockPoolInstance.query).not.toHaveBeenCalled();
    expect(mockPoolInstance.end).not.toHaveBeenCalled();
  });

  it('fails closed when DB_DRIVER=postgres and DATABASE_URL is missing', () => {
    expect(
      () => new PostgresStorageService(makeConfig({ DB_DRIVER: 'postgres' })),
    ).toThrow('DATABASE_URL es obligatorio');
  });

  it('registers idle error listener, creates ff_collections on init, and checks SELECT 1', async () => {
    const service = new PostgresStorageService(
      makeConfig({
        DB_DRIVER: 'postgres',
        DATABASE_URL:
          'postgresql://user:pass@ep-cool.us-east-2.aws.neon.tech/finanzas?sslmode=require',
      }),
    );

    expect(Pool).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionString:
          'postgresql://user:pass@ep-cool.us-east-2.aws.neon.tech/finanzas?sslmode=require',
        max: 5,
      }),
    );
    expect(mockPoolInstance.on).toHaveBeenCalledWith(
      'error',
      expect.any(Function),
    );

    await service.onModuleInit();
    expect(mockPoolInstance.query).toHaveBeenCalledWith(
      expect.stringContaining('CREATE TABLE IF NOT EXISTS ff_collections'),
    );

    await service.checkConnection();
    expect(mockPoolInstance.query).toHaveBeenCalledWith('SELECT 1');

    await service.onModuleDestroy();
    expect(mockPoolInstance.end).toHaveBeenCalledTimes(1);
  });

  it('enables channel binding when DATABASE_URL specifies channel_binding=require', () => {
    new PostgresStorageService(
      makeConfig({
        DB_DRIVER: 'postgres',
        DATABASE_URL:
          'postgresql://user:pass@ep-cool.us-east-2.aws.neon.tech/finanzas?sslmode=require&channel_binding=require',
      }),
    );

    expect(Pool).toHaveBeenCalledWith(
      expect.objectContaining({
        enableChannelBinding: true,
      }),
    );
  });

  it('reads empty or JSONB rows and performs atomic upsert normalized without .json suffix', async () => {
    const service = new PostgresStorageService(
      makeConfig({
        DB_DRIVER: 'postgres',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/finanzas',
      }),
    );

    mockPoolInstance.query
      .mockResolvedValueOnce({ rows: [] }) // CREATE TABLE
      .mockResolvedValueOnce({ rows: [] }); // SELECT empty
    const empty = await service.readCollection('accounts.json');
    expect(empty).toEqual([]);
    expect(mockPoolInstance.query).toHaveBeenLastCalledWith(
      'SELECT data FROM ff_collections WHERE collection_name = $1',
      ['accounts'],
    );

    mockPoolInstance.query.mockResolvedValueOnce({
      rows: [{ data: [{ id: 'a1', balance: 'enc:v1:abc' }] }],
    });
    const populated = await service.readCollection<{
      id: string;
      balance: string;
    }>('accounts.json');
    expect(populated).toEqual([{ id: 'a1', balance: 'enc:v1:abc' }]);

    mockPoolInstance.query.mockResolvedValueOnce({ rows: [] });
    await service.writeCollection('transactions.json', [{ id: 't1' }]);
    expect(mockPoolInstance.query).toHaveBeenLastCalledWith(
      expect.stringContaining('ON CONFLICT (collection_name)'),
      ['transactions', JSON.stringify([{ id: 't1' }])],
    );
  });

  it('serializes concurrent tasks on runExclusive for the same collection key', async () => {
    const service = new PostgresStorageService(makeConfig({ DB_DRIVER: 'json' }));
    const events: string[] = [];

    const first = service.runExclusive('accounts.json', async () => {
      events.push('first:start');
      await new Promise((resolve) => setTimeout(resolve, 25));
      events.push('first:end');
      return 1;
    });

    const second = service.runExclusive('accounts', async () => {
      events.push('second:start');
      events.push('second:end');
      return 2;
    });

    await expect(Promise.all([first, second])).resolves.toEqual([1, 2]);
    expect(events).toEqual([
      'first:start',
      'first:end',
      'second:start',
      'second:end',
    ]);
  });
});
