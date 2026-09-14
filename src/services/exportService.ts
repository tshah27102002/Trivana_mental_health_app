import { Share, Alert, Platform } from 'react-native';
import { therapeuticJournalAPI } from './api';
import { toastService } from './toastService';

// Mock RNFS for now - can be replaced with actual library later
const RNFS = {
  DocumentDirectoryPath: '',
  writeFile: async (path: string, data: string) => {
    console.log('Mock: Writing file to', path);
    return Promise.resolve();
  },
  readFile: async (path: string) => {
    console.log('Mock: Reading file from', path);
    return Promise.resolve('');
  },
  exists: async (path: string) => {
    console.log('Mock: Checking if file exists at', path);
    return Promise.resolve(false);
  },
  unlink: async (path: string) => {
    console.log('Mock: Deleting file at', path);
    return Promise.resolve();
  }
};

export interface ExportOptions {
  format: 'json' | 'csv' | 'pdf' | 'txt';
  timeframe: 'week' | 'month' | 'all';
  includeResponses: boolean;
  includeMetadata: boolean;
  filters?: {
    category?: string;
    dateFrom?: string;
    dateTo?: string;
  };
}

export interface TherapyEntry {
  _id: string;
  promptTitle: string;
  category: string;
  responses: { [key: string]: string };
  questions: { [key: string]: string };
  timeSpent: number;
  moodBefore?: number;
  moodAfter?: number;
  insights?: string;
  nextSteps?: string;
  emotionalTags?: string[];
  therapyGoals?: string[];
  progressRating?: number;
  sessionDate: string;
  createdAt: string;
}

class ExportService {
  private formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  private formatTimeSpent(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  }

  private getCategoryName(category: string): string {
    const categoryMap: { [key: string]: string } = {
      emotion_processing: 'Emotion Processing',
      anxiety_depression: 'Anxiety & Depression',
      mindfulness_gratitude: 'Mindfulness & Gratitude',
      cbt_therapy: 'CBT Therapy',
      trauma_healing: 'Trauma Healing',
      relationship_dynamics: 'Relationship Dynamics'
    };
    return categoryMap[category] || category.replace('_', ' ');
  }

  async exportToJSON(entries: TherapyEntry[], options: ExportOptions): Promise<string> {
    const exportData = {
      exportedAt: new Date().toISOString(),
      exportOptions: options,
      totalEntries: entries.length,
      timeframe: options.timeframe,
      entries: entries.map(entry => ({
        id: entry._id,
        title: entry.promptTitle,
        category: this.getCategoryName(entry.category),
        sessionDate: entry.sessionDate,
        completedAt: this.formatDate(entry.createdAt),
        timeSpent: this.formatTimeSpent(entry.timeSpent),
        ...(options.includeResponses && {
          questionsAndResponses: Object.entries(entry.responses).map(([key, response]) => ({
            question: entry.questions?.[key] || `Question ${parseInt(key) + 1}`,
            response: response
          }))
        }),
        ...(options.includeMetadata && {
          moodBefore: entry.moodBefore,
          moodAfter: entry.moodAfter,
          moodImprovement: entry.moodAfter && entry.moodBefore 
            ? entry.moodAfter - entry.moodBefore 
            : null,
          insights: entry.insights,
          nextSteps: entry.nextSteps,
          emotionalTags: entry.emotionalTags,
          therapyGoals: entry.therapyGoals,
          progressRating: entry.progressRating
        })
      }))
    };

    return JSON.stringify(exportData, null, 2);
  }

  async exportToCSV(entries: TherapyEntry[], options: ExportOptions): Promise<string> {
    const headers = [
      'Date',
      'Session Date',
      'Title',
      'Category',
      'Time Spent',
      'Mood Before',
      'Mood After',
      'Mood Change',
      'Progress Rating',
      'Emotional Tags',
      'Therapy Goals'
    ];

    if (options.includeResponses) {
      // Find max number of questions across all entries
      const maxQuestions = Math.max(...entries.map(entry => 
        Object.keys(entry.responses).length
      ));
      
      for (let i = 0; i < maxQuestions; i++) {
        headers.push(`Question ${i + 1}`);
        headers.push(`Response ${i + 1}`);
      }
    }

    if (options.includeMetadata) {
      headers.push('Insights', 'Next Steps');
    }

    const csvRows = [headers.join(',')];

    entries.forEach(entry => {
      const row = [
        `"${this.formatDate(entry.createdAt)}"`,
        `"${entry.sessionDate}"`,
        `"${entry.promptTitle}"`,
        `"${this.getCategoryName(entry.category)}"`,
        `"${this.formatTimeSpent(entry.timeSpent)}"`,
        entry.moodBefore || '',
        entry.moodAfter || '',
        entry.moodAfter && entry.moodBefore 
          ? entry.moodAfter - entry.moodBefore 
          : '',
        entry.progressRating || '',
        `"${(entry.emotionalTags || []).join(', ')}"`,
        `"${(entry.therapyGoals || []).join(', ')}"`,
      ];

      if (options.includeResponses) {
        const maxQuestions = Math.max(...entries.map(e => 
          Object.keys(e.responses).length
        ));
        
        for (let i = 0; i < maxQuestions; i++) {
          const key = i.toString();
          const question = entry.questions?.[key] || '';
          const response = entry.responses[key] || '';
          row.push(`"${question}"`, `"${response}"`);
        }
      }

      if (options.includeMetadata) {
        row.push(
          `"${entry.insights || ''}"`,
          `"${entry.nextSteps || ''}"`,
        );
      }

      csvRows.push(row.join(','));
    });

    return csvRows.join('\n');
  }

  async exportToTXT(entries: TherapyEntry[], options: ExportOptions): Promise<string> {
    let content = `THERAPY JOURNAL EXPORT\n`;
    content += `Generated: ${new Date().toLocaleDateString()}\n`;
    content += `Timeframe: ${options.timeframe}\n`;
    content += `Total Entries: ${entries.length}\n`;
    content += `${'='.repeat(50)}\n\n`;

    entries.forEach((entry, index) => {
      content += `ENTRY ${index + 1}\n`;
      content += `Date: ${this.formatDate(entry.createdAt)}\n`;
      content += `Session Date: ${entry.sessionDate}\n`;
      content += `Title: ${entry.promptTitle}\n`;
      content += `Category: ${this.getCategoryName(entry.category)}\n`;
      content += `Time Spent: ${this.formatTimeSpent(entry.timeSpent)}\n`;
      
      if (entry.moodBefore && entry.moodAfter) {
        content += `Mood: ${entry.moodBefore} → ${entry.moodAfter} (${entry.moodAfter - entry.moodBefore > 0 ? '+' : ''}${entry.moodAfter - entry.moodBefore})\n`;
      }
      
      if (entry.progressRating) {
        content += `Progress Rating: ${entry.progressRating}/10\n`;
      }

      if (entry.emotionalTags && entry.emotionalTags.length > 0) {
        content += `Emotional Tags: ${entry.emotionalTags.join(', ')}\n`;
      }

      if (entry.therapyGoals && entry.therapyGoals.length > 0) {
        content += `Therapy Goals: ${entry.therapyGoals.join(', ')}\n`;
      }

      content += `\n`;

      if (options.includeResponses) {
        content += `QUESTIONS & RESPONSES:\n`;
        Object.entries(entry.responses).forEach(([key, response]) => {
          const question = entry.questions?.[key] || `Question ${parseInt(key) + 1}`;
          content += `Q: ${question}\n`;
          content += `A: ${response}\n\n`;
        });
      }

      if (options.includeMetadata) {
        if (entry.insights) {
          content += `INSIGHTS:\n${entry.insights}\n\n`;
        }
        if (entry.nextSteps) {
          content += `NEXT STEPS:\n${entry.nextSteps}\n\n`;
        }
      }

      content += `${'-'.repeat(30)}\n\n`;
    });

    return content;
  }

  async exportData(options: ExportOptions): Promise<void> {
    try {
      toastService.show('Preparing export...', 'info');

      // Fetch data from API
      const response = await therapeuticJournalAPI.getHistory({
        page: 1,
        limit: 1000, // Get all entries
        includeResponses: options.includeResponses ? 'true' : 'false',
        ...options.filters
      });

      if (!response.success) {
        throw new Error('Failed to fetch therapy data');
      }

      const entries = response.data.entries as TherapyEntry[];

      if (entries.length === 0) {
        toastService.show('No entries found for export', 'warning');
        return;
      }

      let content: string;
      let fileName: string;
      let mimeType: string;

      // Generate content based on format
      switch (options.format) {
        case 'json':
          content = await this.exportToJSON(entries, options);
          fileName = `therapy_journal_${options.timeframe}_${new Date().toISOString().split('T')[0]}.json`;
          mimeType = 'application/json';
          break;
        case 'csv':
          content = await this.exportToCSV(entries, options);
          fileName = `therapy_journal_${options.timeframe}_${new Date().toISOString().split('T')[0]}.csv`;
          mimeType = 'text/csv';
          break;
        case 'txt':
          content = await this.exportToTXT(entries, options);
          fileName = `therapy_journal_${options.timeframe}_${new Date().toISOString().split('T')[0]}.txt`;
          mimeType = 'text/plain';
          break;
        default:
          throw new Error('Unsupported export format');
      }

      // Create temporary file
      const filePath = `${RNFS.DocumentDirectoryPath}/${fileName}`;
      await RNFS.writeFile(filePath, content, 'utf8');

      // Share the file
      await Share.share({
        url: `file://${filePath}`,
        title: 'Therapy Journal Export',
        message: `Your therapy journal export (${entries.length} entries)`
      });

      toastService.show(`Export completed: ${entries.length} entries`, 'success');

    } catch (error) {
      console.error('Export error:', error);
      toastService.show('Export failed. Please try again.', 'error');
    }
  }

  showExportOptions(onExport: (options: ExportOptions) => void): void {
    Alert.alert(
      'Export Therapy Journal',
      'Choose export format and options',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'JSON (Complete)', 
          onPress: () => onExport({
            format: 'json',
            timeframe: 'all',
            includeResponses: true,
            includeMetadata: true
          })
        },
        { 
          text: 'CSV (Spreadsheet)', 
          onPress: () => onExport({
            format: 'csv',
            timeframe: 'all',
            includeResponses: true,
            includeMetadata: true
          })
        },
        { 
          text: 'Text (Readable)', 
          onPress: () => onExport({
            format: 'txt',
            timeframe: 'all',
            includeResponses: true,
            includeMetadata: true
          })
        }
      ]
    );
  }
}

export const exportService = new ExportService();