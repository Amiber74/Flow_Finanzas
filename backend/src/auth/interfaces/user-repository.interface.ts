export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface UserEntity {
  id: string;
  username: string;
  usernameBlindIndex: string;
  passwordHash: string;
  mustChangePassword: boolean;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface IUserRepository {
  count(): Promise<number>;
  findById(id: string): Promise<UserEntity | null>;
  findByUsernameBlindIndex(blindIndex: string): Promise<UserEntity | null>;
  create(
    data: Omit<UserEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<UserEntity>;
  update(
    id: string,
    patch: Partial<
      Pick<
        UserEntity,
        'passwordHash' | 'mustChangePassword' | 'tokenVersion' | 'lastLoginAt'
      >
    >,
  ): Promise<UserEntity>;
}
