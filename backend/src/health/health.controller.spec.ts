import { ConfigService } from '@nestjs/config';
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
});
