export const ADVISOR_MESSAGE_REPOSITORY = Symbol('ADVISOR_MESSAGE_REPOSITORY');

export type AdvisorMessageRole = 'user' | 'assistant';

export type AdvisorResponseMode = 'GEMINI' | 'LOCAL_ENGINE';

export interface AdvisorMessageEntity {
  id: string;
  userId: string;
  role: AdvisorMessageRole;
  content: string;
  mode: AdvisorResponseMode;
  createdAt: string;
}

export interface IAdvisorMessageRepository {
  findByUserId(userId: string): Promise<AdvisorMessageEntity[]>;
  append(
    data: Omit<AdvisorMessageEntity, 'id' | 'createdAt'>,
  ): Promise<AdvisorMessageEntity>;
  clearByUserId(userId: string): Promise<number>;
}
