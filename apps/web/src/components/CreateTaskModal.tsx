import React, { useState } from 'react';
import type { TaskDifficulty, TimeBlock, CreateTaskInput } from '@shared/types/task.types';
import { DIFFICULTY_LABELS, DIFFICULTY_XP } from '@shared/constants/gamification';
import { Modal } from '@ui/components/Modal';
import { Button } from '@ui/components/Button';
import { Input, Textarea, Select } from '@ui/components/Input';

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: CreateTaskInput) => void;
}

const difficultyOptions = (['E', 'D', 'C', 'B', 'A', 'S'] as TaskDifficulty[]).map((d) => ({
  value: d,
  label: `${DIFFICULTY_LABELS[d]} (+${DIFFICULTY_XP[d]} XP)`,
}));

const blockOptions = [
  { value: '', label: 'No time block' },
  { value: 'morning', label: '🌅 Morning (6AM-12PM)' },
  { value: 'afternoon', label: '☀️ Afternoon (12PM-6PM)' },
  { value: 'evening', label: '🌙 Evening (6PM-11PM)' },
];

const priorityOptions = [
  { value: '1', label: '1 — Low' },
  { value: '2', label: '2 — Below Normal' },
  { value: '3', label: '3 — Normal' },
  { value: '4', label: '4 — High' },
  { value: '5', label: '5 — Critical' },
];

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({ isOpen, onClose, onSubmit }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<TaskDifficulty>('D');
  const [estimateMinutes, setEstimateMinutes] = useState('30');
  const [scheduledBlock, setScheduledBlock] = useState('');
  const [priority, setPriority] = useState('3');
  const [tags, setTags] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      setError('Quest title is required');
      return;
    }

    if (title.length > 200) {
      setError('Title must be under 200 characters');
      return;
    }

    onSubmit({
      title: title.trim(),
      description: description.trim(),
      difficulty,
      estimateMinutes: parseInt(estimateMinutes) || 30,
      scheduledBlock: (scheduledBlock || null) as TimeBlock | null,
      priority: parseInt(priority) || 3,
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    });

    // Reset form
    setTitle('');
    setDescription('');
    setDifficulty('D');
    setEstimateMinutes('30');
    setScheduledBlock('');
    setPriority('3');
    setTags('');
    setError('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="New Quest" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          id="task-title"
          label="Quest Title"
          placeholder="Enter your quest..."
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setError('');
          }}
          error={error}
          autoFocus
        />

        <Textarea
          id="task-description"
          label="Description (Optional)"
          placeholder="Quest details..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
        />

        <div className="grid grid-cols-2 gap-4">
          <Select
            id="task-difficulty"
            label="Difficulty Rank"
            options={difficultyOptions}
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as TaskDifficulty)}
          />
          <Input
            id="task-estimate"
            label="Estimate (minutes)"
            type="number"
            min="1"
            max="1440"
            value={estimateMinutes}
            onChange={(e) => setEstimateMinutes(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select
            id="task-block"
            label="Time Block"
            options={blockOptions}
            value={scheduledBlock}
            onChange={(e) => setScheduledBlock(e.target.value)}
          />
          <Select
            id="task-priority"
            label="Priority"
            options={priorityOptions}
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          />
        </div>

        <Input
          id="task-tags"
          label="Tags (comma separated)"
          placeholder="work, personal, urgent"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
        />

        {/* Preview */}
        <div className="bg-solo-bg/50 border-solo-border/30 rounded-lg border p-3">
          <p className="mb-1 text-[10px] uppercase tracking-wider text-gray-600">Quest Preview</p>
          <div className="flex items-center gap-2">
            <span
              className={`rounded px-1.5 py-0.5 text-xs font-bold ${
                difficulty === 'S'
                  ? 'bg-rank-S/15 text-rank-S'
                  : difficulty === 'A'
                    ? 'bg-rank-A/15 text-rank-A'
                    : 'bg-rank-D/15 text-rank-D'
              }`}
            >
              {difficulty}
            </span>
            <span className="text-sm text-gray-300">{title || 'Quest title...'}</span>
            <span className="text-neon-amber ml-auto text-xs">+{DIFFICULTY_XP[difficulty]} XP</span>
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" variant="primary" className="flex-1">
            Create Quest
          </Button>
        </div>
      </form>
    </Modal>
  );
};
