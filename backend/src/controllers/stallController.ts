import type { Request, Response } from 'express';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import type { IdParam } from '../schemas/common.ts';
import type { CreateStallInput, StallQuery, UpdateStallInput } from '../schemas/stallSchema.ts';
import { StallService } from '../services/stallService.ts';

export class StallController {
  constructor(
    private readonly stallService: StallService = new StallService(),
  ) {}

  getStalls = async (_req: Request, res: Response): Promise<void> => {
    const query = getValidated<StallQuery>(res, 'query');
    const data = await this.stallService.list(query);
    res.status(200).json({ status: 'success', data });
  };

  /** Warung yang boleh dikelola user yang sedang login. */
  getMyStalls = async (req: Request, res: Response): Promise<void> => {
    const user = getUser(req);
    const data = await this.stallService.listByOwner(user.id);

    res.status(200).json({ status: 'success', data });
  };

  getStall = async (_req: Request, res: Response): Promise<void> => {
    const params = getValidated<IdParam>(res, 'params');
    const data = await this.stallService.get(params.id);
    res.status(200).json({ status: 'success', data });
  };

  createStall = async (req: Request, res: Response): Promise<void> => {
    const user = getUser(req);
    const input = getValidated<CreateStallInput>(res, 'body');
    const data = await this.stallService.create(input, user);
    res.status(201).json({ status: 'success', data });
  };

  updateStall = async (req: Request, res: Response): Promise<void> => {
    const user = getUser(req);
    const params = getValidated<IdParam>(res, 'params');
    const input = getValidated<UpdateStallInput>(res, 'body');
    const data = await this.stallService.update(params.id, input, user);
    res.status(200).json({ status: 'success', data });
  };

  deleteStall = async (req: Request, res: Response): Promise<void> => {
    const user = getUser(req);
    const params = getValidated<IdParam>(res, 'params');
    await this.stallService.delete(params.id, user);
    res.status(204).send();
  };
}
