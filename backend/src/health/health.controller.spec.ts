import { ConfigService } from '@nestjs/config';
import { ICollectionStorage } from '../common/persistence/collection-storage.interface';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('HealthController', () => {
  it('should return ok status and active db driver', () => {
    const mockConfig = {
      get: jest.fn().mockReturnValue('json'),
    } as unknown as ConfigService;

    const service = new HealthService(mockConfig);
    const controller = new HealthController(service);
    const result = controller.getHealth();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('finanzas-flow-backend');
    expect(result.dbDriver).toBe('json');
    expect(typeof result.timestamp).toBe('string');
  });

  it('should verify active database connectivity via checkConnection', async () => {
    const mockConfig = {
      get: jest.fn().mockReturnValue('postgres'),
    } as unknown as ConfigService;
    const mockStorage: ICollectionStorage = {
      runExclusive: jest.fn(),
      readCollection: jest.fn(),
      writeCollection: jest.fn(),
      checkConnection: jest.fn().mockResolvedValue(undefined),
    };

    const service = new HealthService(mockConfig, mockStorage);
    const controller = new HealthController(service);
    const result = await controller.getDatabaseHealth();

    expect(mockStorage.checkConnection).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('ok');
    expect(result.dbDriver).toBe('postgres');
  });
});
