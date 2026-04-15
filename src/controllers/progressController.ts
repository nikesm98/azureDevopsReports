import { runWiqlQuery, getWorkItemsBatch } from '../services/azureDevOps';

export const getProgressReport = async () => {
    // 1. Query for Tasks assigned to Me that were modified recently
    // Assuming @Me gets the authenticated user
    const wiql = `
        SELECT [System.Id] 
        FROM WorkItems 
        WHERE [System.TeamProject] = @project 
          AND [System.WorkItemType] = 'Task' 
          AND [System.AssignedTo] = @Me 
          AND [System.ChangedDate] >= @StartOfDay - 30 
    `;

    const queryResult = await runWiqlQuery(wiql);
    const taskIds = queryResult.workItems.map((wi: any) => wi.id);

    if (taskIds.length === 0) {
        return { message: "No tasks found for you in the recent period.", stories: [] };
    }

    // 2. Fetch details for these Tasks
    const tasks = await getWorkItemsBatch(taskIds);

    // 3. Extract unique Parent IDs (User Stories) from the tasks
    const parentIds = [...new Set(
        tasks.map(t => t.fields['System.Parent']).filter(id => id !== undefined)
    )] as number[];

    if (parentIds.length === 0) {
        return { message: "Tasks found but they do not have Parent User Stories linked.", stories: [] };
    }

    // 4. Fetch details for the User Stories
    const stories = await getWorkItemsBatch(parentIds);

    // 5. Aggregate data
    const report = stories.map(story => {
        const storyId = story.id;
        const storyTasks = tasks.filter(t => t.fields['System.Parent'] === storyId);

        let totalEstimate = 0;
        let totalCompleted = 0;
        let totalRemaining = 0;

        const tasksDetails = storyTasks.map(t => {
            const est = isNaN(t.fields['Microsoft.VSTS.Scheduling.OriginalEstimate']) ? 0 : Number(t.fields['Microsoft.VSTS.Scheduling.OriginalEstimate']);
            const comp = isNaN(t.fields['Microsoft.VSTS.Scheduling.CompletedWork']) ? 0 : Number(t.fields['Microsoft.VSTS.Scheduling.CompletedWork']);
            const rem = isNaN(t.fields['Microsoft.VSTS.Scheduling.RemainingWork']) ? 0 : Number(t.fields['Microsoft.VSTS.Scheduling.RemainingWork']);

            totalEstimate += est;
            totalCompleted += comp;
            totalRemaining += rem;

            return {
                id: t.id,
                title: t.fields['System.Title'],
                state: t.fields['System.State'],
                estimate: est,
                completed: comp,
                remaining: rem
            };
        });

        // Calculate progress percentage
        const progressPercentage = (totalCompleted + totalRemaining) > 0 
            ? Math.round((totalCompleted / (totalCompleted + totalRemaining)) * 100) 
            : 0;

        return {
            storyId: story.id,
            title: story.fields['System.Title'],
            state: story.fields['System.State'],
            taskCount: storyTasks.length,
            aggregatedHours: {
                totalEstimate,
                totalCompleted,
                totalRemaining
            },
            progressPercentage: `${progressPercentage}%`,
            tasks: tasksDetails
        };
    });

    return {
        timestamp: new Date().toISOString(),
        totalStoriesActive: stories.length,
        totalTasksWorked: tasks.length,
        stories: report
    };
};
