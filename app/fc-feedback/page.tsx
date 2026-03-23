'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { TimePicker } from '@/components/ui/TimePicker';
import { apiClient } from '@/lib/api/client';
import type { FCFeedbackFC } from '@/types/api';

export default function FCFeedbackPage() {
  const [fcs, setFCs] = useState<FCFeedbackFC[]>([]);

  useEffect(() => {
    async function loadFCs() {
      try {
        const response = await fetch('/api/public/fcs');
        const data = await response.json();
        if (data.success) {
          setFCs(data.fcs);
        }
      } catch {
        // Silently fail - users can still type FC name manually if dropdown fails
      }
    }
    loadFCs();
  }, []);

  const now = new Date();
  const currentDate = now.toISOString().split('T')[0];
  const currentTime = now.toISOString().split('T')[1].substring(0, 5);

  const [formData, setFormData] = useState({
    fc_name: '',
    fleet_date: currentDate,
    fleet_time: currentTime,
    fleet_type: '',
    fleet_length: '',
    was_clear: '',
    fc_rating: '',
    had_fun: '',
    roles: '',
    experience: '',
    clarity_improvement: '',
    fc_improvement: '',
    defining_moment: '',
    additional_comments: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitStatus(null);

    try {
      await apiClient.post('/api/fc-feedback', formData);
      setSubmitStatus({
        type: 'success',
        message: 'Feedback submitted successfully! Thank you.',
      });
      const resetNow = new Date();
      const resetDate = resetNow.toISOString().split('T')[0];
      const resetTime = resetNow.toISOString().split('T')[1].substring(0, 5);

      setFormData({
        fc_name: '',
        fleet_date: resetDate,
        fleet_time: resetTime,
        fleet_type: '',
        fleet_length: '',
        was_clear: '',
        fc_rating: '',
        had_fun: '',
        roles: '',
        experience: '',
        clarity_improvement: '',
        fc_improvement: '',
        defining_moment: '',
        additional_comments: '',
      });
    } catch (error: unknown) {
      const errorObj = error as { response?: { data?: { error?: string } } };
      setSubmitStatus({
        type: 'error',
        message: errorObj.response?.data?.error || 'Failed to submit feedback. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>FC Feedback</CardTitle>
          <CardDescription>Provide anonymous feedback about a fleet experience</CardDescription>
        </CardHeader>
        <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* FC Name */}
              <Select
                id="fc_name"
                label="Fleet Commander Name *"
                name="fc_name"
                value={formData.fc_name}
                onChange={handleChange}
                required
              >
                <option value="">Select FC...</option>
                {fcs.map((fc) => (
                  <option key={fc.id} value={fc.main_character_name}>
                    {fc.main_character_name} ({fc.rank})
                  </option>
                ))}
              </Select>

              {/* Fleet Details */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label
                    htmlFor="fleet_date"
                    className="block text-sm font-medium text-foreground mb-2"
                  >
                    Fleet Date <span className="text-error">*</span>
                  </label>
                  <input
                    type="date"
                    id="fleet_date"
                    name="fleet_date"
                    value={formData.fleet_date}
                    onChange={handleChange}
                    required
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary [color-scheme:dark]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="fleet_time"
                    className="block text-sm font-medium text-foreground mb-2"
                  >
                    Fleet Time (EVE) <span className="text-error">*</span>
                  </label>
                  <TimePicker
                    value={formData.fleet_time}
                    onChange={(time) => setFormData({ ...formData, fleet_time: time })}
                    required
                  />
                </div>

                <Select
                  id="fleet_length"
                  label="Fleet Length"
                  name="fleet_length"
                  value={formData.fleet_length}
                  onChange={handleChange}
                >
                  <option value="">Select...</option>
                  <option value="< 1 hour">Less than 1 hour</option>
                  <option value="1-2 hours">1-2 hours</option>
                  <option value="2-3 hours">2-3 hours</option>
                  <option value="3+ hours">3+ hours</option>
                </Select>
              </div>

              {/* Fleet Type */}
              <div>
                <label
                  htmlFor="fleet_type"
                  className="block text-sm font-medium text-foreground mb-2"
                >
                  Fleet Type <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  id="fleet_type"
                  name="fleet_type"
                  value={formData.fleet_type}
                  onChange={handleChange}
                  required
                  placeholder="e.g., Blops, Training, Standard"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Ratings */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Select
                  id="fc_rating"
                  label="FC Rating (1-3) *"
                  name="fc_rating"
                  value={formData.fc_rating}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select...</option>
                  <option value="1">1 - Needs Improvement</option>
                  <option value="2">2 - Good</option>
                  <option value="3">3 - Excellent</option>
                </Select>

                <Select
                  id="had_fun"
                  label="Did you have fun? *"
                  name="had_fun"
                  value={formData.had_fun}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select...</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                  <option value="Somewhat">Somewhat</option>
                </Select>
              </div>

              {/* Communication */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Select
                  id="was_clear"
                  label="Was communication clear?"
                  name="was_clear"
                  value={formData.was_clear}
                  onChange={handleChange}
                >
                  <option value="">Select...</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                  <option value="Mostly">Mostly</option>
                </Select>

                <Select
                  id="experience"
                  label="Your Experience Level"
                  name="experience"
                  value={formData.experience}
                  onChange={handleChange}
                >
                  <option value="">Select...</option>
                  <option value="New">New to BB</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Experienced">Experienced</option>
                </Select>
              </div>

              {/* Roles */}
              <div>
                <label htmlFor="roles" className="block text-sm font-medium text-foreground mb-2">
                  Roles Filled (if any)
                </label>
                <input
                  type="text"
                  id="roles"
                  name="roles"
                  value={formData.roles}
                  onChange={handleChange}
                  placeholder="e.g., Hunter, Bridge, Scanner"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Optional Text Fields */}
              <div>
                <label
                  htmlFor="clarity_improvement"
                  className="block text-sm font-medium text-foreground mb-2"
                >
                  Communication Improvement Suggestions (optional)
                </label>
                <textarea
                  id="clarity_improvement"
                  name="clarity_improvement"
                  value={formData.clarity_improvement}
                  onChange={handleChange}
                  rows={3}
                  placeholder="How could the FC improve communication?"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="fc_improvement"
                  className="block text-sm font-medium text-foreground mb-2"
                >
                  FC Improvement Suggestions (optional)
                </label>
                <textarea
                  id="fc_improvement"
                  name="fc_improvement"
                  value={formData.fc_improvement}
                  onChange={handleChange}
                  rows={3}
                  placeholder="What could the FC improve overall?"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="defining_moment"
                  className="block text-sm font-medium text-foreground mb-2"
                >
                  Defining Moment (optional)
                </label>
                <textarea
                  id="defining_moment"
                  name="defining_moment"
                  value={formData.defining_moment}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Was there a memorable moment during the fleet?"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="additional_comments"
                  className="block text-sm font-medium text-foreground mb-2"
                >
                  Additional Comments (optional)
                </label>
                <textarea
                  id="additional_comments"
                  name="additional_comments"
                  value={formData.additional_comments}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Any other feedback?"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Status Message */}
              {submitStatus && (
                <div
                  className={`rounded-md p-4 ${
                    submitStatus.type === 'success'
                      ? 'bg-success/10 text-success border border-success/20'
                      : 'bg-error/10 text-error border border-error/20'
                  }`}
                >
                  {submitStatus.message}
                </div>
              )}

              {/* Submit Button */}
              <div className="flex justify-end">
                <Button type="submit" disabled={submitting} size="lg">
                  {submitting ? 'Submitting...' : 'Submit Feedback'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
  );
}
