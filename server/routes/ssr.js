import { SsrController } from '../controllers/ssrController.js';
import { StationRepository } from '../repositories/stationRepository.js';
import { rateLimiter } from '../middlewares/security.js';

export function setupSsrRoutes(app, dbProvider, stationRepoFactory = (db) => new StationRepository(db)) {
    const ssrController = new SsrController(dbProvider, stationRepoFactory);
    app.use(rateLimiter, (req, res) => ssrController.handleSsrRequest(req, res));
    return ssrController;
}
