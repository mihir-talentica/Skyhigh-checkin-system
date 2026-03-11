import { TypeOrmModuleOptions } from '@nestjs/typeorm';

export const typeOrmConfig: TypeOrmModuleOptions = {
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USERNAME || 'skyhigh',
  password: process.env.DB_PASSWORD || 'skyhigh123',
  database: process.env.DB_DATABASE || 'skyhigh_checkin',
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  synchronize: false, // Disabled: SQL scripts handle schema in Docker
  logging: process.env.NODE_ENV === 'development',
  migrations: [__dirname + '/../migrations/*{.ts,.js}'],
  migrationsRun: false, // Disabled: synchronize will create tables
};
