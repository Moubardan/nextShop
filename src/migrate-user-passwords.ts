import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { UserService } from './modules/users/application/services/user.service';
import * as bcrypt from 'bcrypt';

async function migratePasswords() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const userService = app.get(UserService);
  const users = await userService.findAll();
  for (const user of users) {
    if (!user.password || user.password.length < 30) { // crude check for non-hashed
      const hash = await bcrypt.hash(user.password || 'changeme', 10);
      user.password = hash;
      await userService.update(user);
      console.log(`Updated password for user: ${user.email}`);
    }
  }
  await app.close();
  console.log('Migration complete.');
}

migratePasswords();
