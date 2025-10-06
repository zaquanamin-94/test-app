import { expect, Page } from '@playwright/test';

export interface DatasetData {
  name: string;
  description?: string;
  pipeline?: string;
  assignee?: string;
}

export async function createDataset(page: Page, data: DatasetData) {
  await page.getByRole('button', { name: /create dataset/i }).click();
  await page.getByLabel(/dataset name/i).fill(data.name);
  
  if (data.description) {
    await page.getByLabel(/description/i).fill(data.description);
  }
  
  if (data.pipeline) {
    await page.getByLabel(/pipeline/i).selectOption(data.pipeline);
  }
  
  await page.getByRole('button', { name: /create/i }).click();
  await page.waitForResponse(response => 
    response.url().includes('/api/v1/datasets') && response.status() === 201
  );
}

export async function selectDatasets(page: Page, count: number) {
  for (let i = 0; i < count; i++) {
    await page.getByRole('checkbox').nth(i).check();
  }
}

export async function filterDatasets(page: Page, query: string) {
  await page.getByPlaceholder(/search datasets/i).fill(query);
  await page.keyboard.press('Enter');
  await page.waitForResponse(response => 
    response.url().includes('/api/v1/datasets') && response.url().includes(query)
  );
}

export async function waitForDatasetList(page: Page) {
  await page.waitForSelector('table tbody tr', { state: 'visible' });
}

export async function uploadNewDataset(page: Page, datasetInfo) {
  // Click New button and then Upload Dataset
  await page.getByRole('button', { name: 'New' }).click();
  await page.getByRole('menuitem', { name: 'Upload Dataset' }).click();

  // modal is shown
  expect(page.getByRole('heading', { name: 'Upload Dataset' })).toBeVisible()
  // fields
  expect(page.getByRole('textbox', { name: 'Data Type' })).toBeVisible()
  expect(page.getByRole('textbox', { name: 'Run ID' })).toBeVisible()
  expect(page.getByRole('textbox', { name: 'Run Name' })).toBeVisible()
  expect(page.getByRole('textbox', { name: 'Run Name' })).toBeVisible()
  expect(page.getByRole('combobox', { name: 'Modality' })).toBeVisible()
  expect(page.getByRole('button', { name: 'Choose File' })).toBeVisible()
  expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible()

  await page.getByRole('textbox', { name: 'Run ID' }).fill(datasetInfo.run_id)
  await page.getByRole('textbox', { name: 'Run Name' }).fill(datasetInfo.run_name)
  // For combobox, click to open dropdown then select option
  await page.getByRole('combobox', { name: 'Modality' }).click()
  await page.getByRole('option', { name: datasetInfo.modality }).click()
  
  // Handle file upload
  const fileInput = page.locator('input[type="file"]')
  await fileInput.setInputFiles('resources/seeds/dataset.zip')
  
  // Verify file was selected
  await expect(page.getByText('dataset.zip')).toBeVisible()
  
  // Submit the form
  await page.getByRole('button', { name: 'Upload' }).click()
  
  // Verify project was created
  await expect(page.getByText('Success', { exact: true })).toBeVisible();
  await expect(page.getByText('Notification SuccessDataset')).toBeVisible();
  await expect(page.getByText(datasetInfo.run_name)).toBeVisible();
}