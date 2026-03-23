'use client';

import { useState } from 'react';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { apiClient } from '@/lib/api/client';

const SERVICE_OPTIONS = [
  'Bombers Bar™ Ratting Assistance',
  'Bombers Bar™ Ore Price Adjustment',
  'Bombers Bar™ Focused "Void" Relaxation Therapy',
  'Bombers Bar™ Bubble Bath',
  'Bombers Bar™ Mass High-Explosives Delivery',
  'Bombers Bar™ Torpedo Delivery',
  'Bombers Bar™ "Hold-me-tight" Escort',
  'Bombers Bar™ Gate Clearing Group',
  'Bombers Bar™ Gate Patrol',
  'Bombers Bar™ Crusade',
];

export default function CustomerSurveyPage() {
  const [formData, setFormData] = useState({
    customer_name: '',
    ship_type: '',
    customer_type: '',
    services: [] as string[],
    satisfaction: '',
    improvements: '',
    additional_feedback: '',
    recommend: '',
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

  const handleCheckboxChange = (service: string) => {
    const updatedServices = formData.services.includes(service)
      ? formData.services.filter((s) => s !== service)
      : [...formData.services, service];

    setFormData({
      ...formData,
      services: updatedServices,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitStatus(null);

    try {
      await apiClient.post('/api/customer-satisfaction-survey', formData);
      setSubmitStatus({
        type: 'success',
        message: 'Survey submitted successfully! Thank you for your feedback.',
      });
      setFormData({
        customer_name: '',
        ship_type: '',
        customer_type: '',
        services: [],
        satisfaction: '',
        improvements: '',
        additional_feedback: '',
        recommend: '',
      });
    } catch (error: unknown) {
      const errorObj = error as { response?: { data?: { error?: string } } };
      setSubmitStatus({
        type: 'error',
        message: errorObj.response?.data?.error || 'Failed to submit survey. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RequireAuth>
      <div className="mx-auto max-w-4xl px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle>Customer Satisfaction Survey</CardTitle>
            <CardDescription>
              Dear Customer, thank you for choosing Bombers Bar™ Services today. To ensure that we
              live up to our standards, please take a minute to fill out this quick survey to give
              us feedback. Your responses are anonymous.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Customer Name */}
              <div>
                <label
                  htmlFor="customer_name"
                  className="block text-sm font-medium text-foreground mb-2"
                >
                  Your name <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  id="customer_name"
                  name="customer_name"
                  value={formData.customer_name}
                  onChange={handleChange}
                  required
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Ship Type */}
              <div>
                <label
                  htmlFor="ship_type"
                  className="block text-sm font-medium text-foreground mb-2"
                >
                  What shiptype were you using? <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  id="ship_type"
                  name="ship_type"
                  value={formData.ship_type}
                  onChange={handleChange}
                  required
                  placeholder="e.g., Rifter, Drake, Raven"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Customer Type */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  Are you a new or a returning customer? <span className="text-error">*</span>
                </label>
                <div className="space-y-2">
                  <label className="flex items-center space-x-2">
                    <input
                      type="radio"
                      name="customer_type"
                      value="I am a new customer"
                      checked={formData.customer_type === 'I am a new customer'}
                      onChange={handleChange}
                      required
                      className="text-primary focus:ring-primary"
                    />
                    <span className="text-foreground">I am a new customer</span>
                  </label>
                  <label className="flex items-center space-x-2">
                    <input
                      type="radio"
                      name="customer_type"
                      value="I am a returning customer"
                      checked={formData.customer_type === 'I am a returning customer'}
                      onChange={handleChange}
                      required
                      className="text-primary focus:ring-primary"
                    />
                    <span className="text-foreground">I am a returning customer</span>
                  </label>
                </div>
              </div>

              {/* Services */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  Which of our services did you get to enjoy? (Select all that apply){' '}
                  <span className="text-error">*</span>
                </label>
                <div className="space-y-2 border border-border rounded-md p-4 bg-background">
                  {SERVICE_OPTIONS.map((service) => (
                    <label key={service} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={formData.services.includes(service)}
                        onChange={() => handleCheckboxChange(service)}
                        className="text-primary focus:ring-primary rounded"
                      />
                      <span className="text-foreground">{service}</span>
                    </label>
                  ))}
                </div>
                {formData.services.length === 0 && (
                  <p className="text-sm text-foreground-muted mt-1">
                    Please select at least one service
                  </p>
                )}
              </div>

              {/* Satisfaction */}
              <Select
                id="satisfaction"
                label="How satisfied were you with our services? *"
                name="satisfaction"
                value={formData.satisfaction}
                onChange={handleChange}
                required
              >
                <option value="">Select...</option>
                <option value="Very Satisfied">Very Satisfied</option>
                <option value="Satisfied">Satisfied</option>
                <option value="Somewhat Satisfied">Somewhat Satisfied</option>
                <option value="Slightly Disappointed">Slightly Disappointed</option>
              </Select>

              {/* Improvements */}
              <div>
                <label
                  htmlFor="improvements"
                  className="block text-sm font-medium text-foreground mb-2"
                >
                  Are there any things we could improve to make our service more enjoyable?
                  (optional)
                </label>
                <textarea
                  id="improvements"
                  name="improvements"
                  value={formData.improvements}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Your suggestions for improvement..."
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Additional Feedback */}
              <div>
                <label
                  htmlFor="additional_feedback"
                  className="block text-sm font-medium text-foreground mb-2"
                >
                  Is there anything else you would like to tell us about your experience with us?
                  (optional)
                </label>
                <textarea
                  id="additional_feedback"
                  name="additional_feedback"
                  value={formData.additional_feedback}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Any other comments about your experience..."
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Recommend */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  Based on your experience, would you recommend us to a friend?{' '}
                  <span className="text-error">*</span>
                </label>
                <div className="space-y-2">
                  <label className="flex items-center space-x-2">
                    <input
                      type="radio"
                      name="recommend"
                      value="Yes"
                      checked={formData.recommend === 'Yes'}
                      onChange={handleChange}
                      required
                      className="text-primary focus:ring-primary"
                    />
                    <span className="text-foreground">Yes</span>
                  </label>
                  <label className="flex items-center space-x-2">
                    <input
                      type="radio"
                      name="recommend"
                      value="No"
                      checked={formData.recommend === 'No'}
                      onChange={handleChange}
                      required
                      className="text-primary focus:ring-primary"
                    />
                    <span className="text-foreground">No</span>
                  </label>
                </div>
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
                <Button
                  type="submit"
                  disabled={submitting || formData.services.length === 0}
                  size="lg"
                >
                  {submitting ? 'Submitting...' : 'Submit Survey'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </RequireAuth>
  );
}
