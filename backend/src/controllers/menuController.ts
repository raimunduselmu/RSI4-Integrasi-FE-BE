import type { Request, Response } from 'express';
import { getUser } from '../middlewares/auth.ts';
import {
  parseMenuId,
  type CreateMenuInput,
} from '../schemas/menuSchema.ts';
import { MenuService } from '../services/menuService.ts';

export class MenuController {
  constructor(private readonly menuService: MenuService = new MenuService()) {}

  getMenus = async (req: Request, res: Response): Promise<void> => {
    const stallId = Number(req.query.stallId);
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const available = req.query.available;

    // Filter ringan untuk katalog publik (halaman detail warung memakai stallId).
    const data = (await this.menuService.getAllMenus()).filter(
      (menu) =>
        (!Number.isInteger(stallId) || stallId <= 0 || menu.stallId === stallId) &&
        (!search || menu.name.toLowerCase().includes(search)) &&
        (available === undefined || menu.isAvailable === (available === 'true')),
    );
    res.status(200).json({ status: 'success', data });
  };

  getMenu = async (req: Request, res: Response): Promise<void> => {
    const id = parseMenuId(req.params.id);
    const data = await this.menuService.getMenuById(id);
    res.status(200).json({ status: 'success', data });
  };

  createMenu = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as CreateMenuInput;
    const user = getUser(req);
    const data = await this.menuService.createMenu(input, user);

    res.status(201).json({
      status: 'success',
      message: 'Menu berhasil ditambahkan.',
      data,
    });
  };

  updateMenu = async (req: Request, res: Response): Promise<void> => {
    const id = parseMenuId(req.params.id);
    const input = req.body as CreateMenuInput;
    const user = getUser(req);
    const data = await this.menuService.updateMenu(id, input, user);

    res.status(200).json({
      status: 'success',
      message: 'Menu berhasil diperbarui.',
      data,
    });
  };

  deleteMenu = async (req: Request, res: Response): Promise<void> => {
    const id = parseMenuId(req.params.id);
    const user = getUser(req);
    await this.menuService.deleteMenu(id, user);

    res.status(204).send();
  };
}
