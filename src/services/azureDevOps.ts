import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const ADO_ORG = process.env.AZURE_ORG;
const ADO_PROJECT = process.env.AZURE_PROJECT;
const ADO_PAT = process.env.AZURE_PAT;

const authHeader = `Basic ${Buffer.from(`:${ADO_PAT}`).toString('base64')}`;

const devopsApi = axios.create({
    baseURL: `https://dev.azure.com/${ADO_ORG}/${ADO_PROJECT}/_apis`,
    headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
    }
});

export const runWiqlQuery = async (query: string) => {
    const response = await devopsApi.post('/wit/wiql?api-version=7.1-preview.2', { query });
    return response.data;
};

export const getWorkItemsBatch = async (ids: number[]) => {
    if (ids.length === 0) return [];
    
    // Process IDs in chunks of 200 to adhere to API limits
    const chunkSize = 200;
    let allItems: any[] = [];
    
    for (let i = 0; i < ids.length; i += chunkSize) {
        const chunk = ids.slice(i, i + chunkSize);
        const response = await devopsApi.post('/wit/workitemsbatch?api-version=7.1-preview.1', {
            ids: chunk,
            fields: [
                "System.Id",
                "System.Title",
                "System.WorkItemType",
                "System.State",
                "System.Parent",
                "Microsoft.VSTS.Scheduling.OriginalEstimate",
                "Microsoft.VSTS.Scheduling.CompletedWork",
                "Microsoft.VSTS.Scheduling.RemainingWork",
                "System.AssignedTo"
            ]
        });
        allItems = allItems.concat(response.data.value);
    }
    
    return allItems;
};
