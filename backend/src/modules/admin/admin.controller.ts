import type { Request, Response } from 'express';
import type { AdminService } from './admin.service';

/** HTTP adapter for admin reporting. */
export class AdminController {
  constructor(private readonly service: AdminService) {}

  summary = async (_req: Request, res: Response): Promise<void> => {
    const summary = await this.service.summary();
    res.status(200).json({ summary });
  };
}
