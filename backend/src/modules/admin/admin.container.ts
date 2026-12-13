import { PrismaAdminRepository } from './admin.repository';
import { AdminService } from './admin.service';

/** Composition root for the admin module. */
export const adminService = new AdminService(new PrismaAdminRepository());
