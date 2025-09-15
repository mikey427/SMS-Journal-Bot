/**
 * Demo script showing how to use the scheduling service
 * This is for demonstration purposes only
 */

import { PromptScheduler } from './PromptScheduler';
import { UserPreferences } from '../../types/user';

async function demonstrateScheduling() {
  console.log('🚀 Starting Scheduling Service Demo');

  // Create a new prompt scheduler
  const promptScheduler = new PromptScheduler();

  // Mock user preferences
  const userPreferences: UserPreferences = {
    timeZone: 'America/New_York',
    preferredTimeWindow: { start: '09:00', end: '17:00' },
    questionCategories: ['general', 'reflection'],
    followUpEnabled: true,
    emailSummaryEnabled: true,
  };

  const userId = 'demo-user-123';

  try {
    // Schedule daily prompts for the user
    console.log('📅 Scheduling daily prompts...');
    const dailyScheduled = await promptScheduler.scheduleDailyPrompts(
      userId,
      userPreferences
    );
    console.log(`Daily prompts scheduled: ${dailyScheduled}`);

    // Get user's scheduled prompts
    const scheduledPrompts = promptScheduler.getUserScheduledPrompts(userId);
    console.log(`📋 User has ${scheduledPrompts.length} scheduled prompts`);

    if (scheduledPrompts.length > 0) {
      const nextPrompt = scheduledPrompts[0];
      console.log(
        `⏰ Next prompt scheduled for: ${nextPrompt.scheduledTime.toISOString()}`
      );
      console.log(`📱 Prompt type: ${nextPrompt.promptType}`);
    }

    // Schedule a follow-up
    console.log('📞 Scheduling follow-up...');
    const followUpId = await promptScheduler.scheduleFollowUp(userId, 30); // 30 minutes
    console.log(`Follow-up scheduled with ID: ${followUpId}`);

    // Get user schedule details
    const userSchedule = promptScheduler.getUserSchedule(userId);
    if (userSchedule) {
      console.log('👤 User Schedule Details:');
      console.log(`  - Time Zone: ${userSchedule.timeZone}`);
      console.log(
        `  - Time Window: ${userSchedule.preferredTimeWindow.start} - ${userSchedule.preferredTimeWindow.end}`
      );
      console.log(`  - Follow-up Enabled: ${userSchedule.followUpEnabled}`);
      console.log(
        `  - Next Prompt: ${userSchedule.nextPromptScheduled?.toISOString()}`
      );
    }

    // Schedule a custom prompt
    console.log('🎯 Scheduling custom prompt...');
    const customPromptId = await promptScheduler.scheduleCustomPrompt({
      userId,
      promptType: 'custom',
      scheduledTime: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
    });
    console.log(`Custom prompt scheduled with ID: ${customPromptId}`);

    // Show all scheduled prompts
    const allPrompts = promptScheduler.getUserScheduledPrompts(userId);
    console.log(`📊 Total scheduled prompts: ${allPrompts.length}`);
    allPrompts.forEach((prompt, index) => {
      console.log(
        `  ${index + 1}. ${prompt.promptType} - ${prompt.scheduledTime.toISOString()} (${prompt.status})`
      );
    });

    console.log('✅ Demo completed successfully!');
  } catch (error) {
    console.error('❌ Demo failed:', error);
  } finally {
    // Clean up
    promptScheduler.shutdown();
    console.log('🛑 Scheduler shut down');
  }
}

// Run the demo if this file is executed directly
if (require.main === module) {
  demonstrateScheduling().catch(console.error);
}

export { demonstrateScheduling };
