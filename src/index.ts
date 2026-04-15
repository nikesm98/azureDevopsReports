import express from 'express';
import dotenv from 'dotenv';
import { getProgressReport } from './controllers/progressController';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.get('/api/my-progress', async (req, res) => {
    try {
        const report = await getProgressReport();
        res.json(report);
    } catch (error: any) {
        console.error("Error generating report:", error.response?.data || error.message);
        res.status(500).json({ error: 'Failed to generate report' });
    }
});

app.listen(port, () => {
    console.log(`Azure DevOps Tracker backend running at http://localhost:${port}`);
});
