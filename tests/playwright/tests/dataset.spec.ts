import { test, expect } from '@playwright/test';
import { uploadNewDataset } from './helpers/dataset.helper';

test.describe('Dataset List for Annotators', () => {
  const testDataset = {
    run_id: "test-dataset-" + Date.now(),
    run_name: "[Test] Dataset " + Date.now(),
    modality: "text"      
  };

  test.beforeAll(async ({ page }) => {
    // Login as admin user, upload a dataset, and start
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_admin');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();
    
    // Wait for successful login and navigate to projects
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');

    // upload a dataset
    await uploadNewDataset(page, testDataset);
    await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
    await page.getByText(testDataset.run_name, { exact: true }).click();

    // start annotation
    await expect(page.getByRole('button', { name: 'Start Annotation' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start Annotation' })).toBeEnabled();
    await page.getByRole('button', { name: 'Start Annotation' }).click();
    await expect(page.getByRole('dialog', { name: 'Confirm Start Annotation' })).toBeVisible();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.getByRole('dialog', { name: 'Confirm Start Annotation' })).not.toBeVisible();
  });

  test.beforeEach(async ({ page }) => {
    // Login as annotator user
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_annotator');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();
    
    // Wait for successful login and navigate to dataset
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await page.goto('/dataset');
    await page.waitForLoadState('networkidle');
  });

  test('should be able to search the uploaded dataset', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
  });
});

test.describe('Dataset Viewer', () => {
  let testDataset: any;

  const adminStats = {
    total: 3300,
    unassigned: 3100,
    not_started: 200,
    in_progress: 0,
    annotation_complete: 0,
    ready_for_qa: 0,
    qa_approve: 0,
    rework: 0,
  }

  test.beforeEach(async ({ page }) => {
    testDataset = {
      run_id: "test-dataset-" + Date.now(),
      run_name: "[Test] Dataset " + Date.now(),
      modality: "text"      
    };
  
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_admin');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();
    
    // Wait for successful login and navigate to projects
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');

    // upload a dataset
    await uploadNewDataset(page, testDataset);
    await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
    //await page.getByText(testDataset.run_name, { exact: true }).click();
    await page.getByText(testDataset.run_name, { exact: true }).dblclick();
  });

  test('should be able to open the dataset viewer', async ({ page }) => {
    // should redirect to dataset-view
    await expect(page).toHaveURL(/\/dataset-view\/.+/);
  });

  test('should see page elements on the Dataset Viewer', async ({ page }) => {
    // should see the dataset details
    await expect(page.getByRole('heading', { name: testDataset.run_name })).toBeVisible();
    // template for this test data will always be the default for the modality
    await expect(page.getByText('Template: Text Basic')).toBeVisible();
    // close button
    await expect(page.locator('.MuiIconButton-root.MuiIconButton-variantPlain.MuiIconButton-colorNeutral.MuiIconButton-sizeSm').first()).toBeVisible();
    // stats, initial values to this test data will always be 200
    await expect(page.getByText(`Total${adminStats.total}`)).toBeVisible();
    await expect(page.getByText(`Unassigned${adminStats.unassigned}`)).toBeVisible();
    await expect(page.getByText(`Not Started${adminStats.not_started}`)).toBeVisible();
    await expect(page.getByText(`In Progress${adminStats.in_progress}`)).toBeVisible();
    await expect(page.getByText(`Annotation Complete${adminStats.annotation_complete}`)).toBeVisible();
    await expect(page.getByText(`Ready for QA${adminStats.ready_for_qa}`)).toBeVisible();
    await expect(page.getByText(`QA Approve${adminStats.qa_approve}`)).toBeVisible();
    await expect(page.getByText(`Rework${adminStats.rework}`)).toBeVisible();

    // search bar, actions
    await expect(page.getByRole('textbox', { name: 'Search data...' })).toBeVisible();

    // table base columns, always the default for the test data
    await expect(page.getByRole('cell', { name: 'ID', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Question', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Answer', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Domain' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Task' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Reason' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Reviewer' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Assignee' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Status' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Not Usable' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'QA Feedback' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'QA Flag' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Question Improved' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Answer Improved' })).toBeVisible();

    // page, defaults to page 1
    await expect(page.getByText(`/ page1-20 of ${adminStats.total} items123456...165`)).toBeVisible();
  });

  test('should be able to search data in the Dataset Viewer', async ({ page }) => {
    // Wait for navigation to dataset viewer
    await expect(page).toHaveURL(/\/dataset-view\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    
    // Wait for the table to load
    await page.waitForSelector('tbody tr');
    
    // Get the ID value from the first row's ID column
    // The ID is rendered as a Link element in the first data cell after the checkbox
    const firstRowId = await page.locator('tbody tr').first().locator('td').nth(1).locator('a').textContent();
    console.log('First row ID:', firstRowId);
    
    // Get the value from the column next to ID (third td element)
    const firstRowQuestion = await page.locator('tbody tr').first().locator('td').nth(2).textContent();
    console.log('First row Question:', firstRowQuestion);

    // search by ID
    await page.getByRole('textbox', { name: 'Search data...' }).fill(firstRowId ?? '');
    // show page number to prove that search works properly
    await expect(page.getByText('/ page1-1 of 1 items1')).toBeVisible();

    // search by Question
    await page.getByRole('textbox', { name: 'Search data...' }).fill(firstRowQuestion?.split(/[\r\n]/)[0]?.replace(/\.\.\.$/,'') ?? '');
    // show page number to prove that search works properly
    await expect(page.getByText('/ page1-1 of 1 items1')).toBeVisible();

    // show enabled clear filter
    await expect(page.getByRole('button', { name: 'Clear all filters' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear all filters' })).toBeEnabled();
    
    // clear filter
    await page.getByRole('button', { name: 'Clear all filters' }).click();

    // page, defaults to page 1
    await expect(page.getByText(`/ page1-20 of ${adminStats.total} items123456...165`)).toBeVisible();
  });

  test('should be able to filter data', async ({ page }) => {
    await page.getByText('Not Started200').click();
    await expect(page.getByText('/ page1-20 of 200 items123456...10')).toBeVisible();

    // via table header
    await page.getByRole('cell', { name: 'Reviewer' }).getByRole('button').click();
    await page.getByRole('textbox', { name: 'Search reviewers...' }).fill('Dot Annotator');
    await page.locator('#dataset-filter-popper').getByText('DOT Annotator').click();
    await page.getByRole('button', { name: 'Apply (1)' }).click();
    await expect(page.locator('div').filter({ hasText: /^20 \/ page1-0 of 0 items$/ }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear all filters' })).toBeEnabled();
    await page.getByRole('button', { name: 'Clear all filters' }).click();

    await page.getByRole('cell', { name: 'Assignee' }).getByRole('button').click();
    await page.getByRole('textbox', { name: 'Search assignees...' }).fill('Dot Annotator');
    await page.locator('#dataset-filter-popper').getByText('DOT Annotator').click();
    await page.getByRole('button', { name: 'Apply (1)' }).click();
    await expect(page.getByText('/ page1-20 of 200 items123456...10')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear all filters' })).toBeEnabled();
    await page.getByRole('button', { name: 'Clear all filters' }).click();

    await page.getByRole('cell', { name: 'Status' }).getByRole('button').click();
    await page.getByRole('textbox', { name: 'Search statuses...' }).fill('Not Started');
    await page.locator('#dataset-filter-popper').getByText('Not Started').click();
    await page.getByRole('button', { name: 'Apply (1)' }).click();
    await expect(page.getByText('/ page1-20 of 200 items123456...10')).toBeVisible();
    await expect(page.getByText('Not Started200')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear all filters' })).toBeEnabled();
    await page.getByRole('button', { name: 'Clear all filters' }).click();
  });

  test('should be able to bulk update selected data', async ({ page }) => {
    // Wait for table to load
    await page.waitForSelector('tbody tr');

    await expect(page.getByRole('button', { name: 'Update' })).toBeDisabled();

    // Click the select-all checkbox in the table header
    await page.locator('thead tr th').first().getByRole('checkbox').click();
    await expect(page.getByRole('button', { name: 'Update' })).toBeEnabled();

    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.getByRole('dialog', { name: 'Bulk Update' })).toBeVisible();

    // Assign to Dot Annotator
    await page.getByText('Select assignee (optional)').click();
    await page.getByRole('option', { name: 'DOT Annotator (dot_annotator)' }).click();
    // Set Not Started
    await page.getByText('Select status (optional)').click();
    await page.getByRole('option', { name: 'Not Started' }).click();
    await page.getByRole('button', { name: 'Update' }).click();

    // data cards updated
    await expect(page.getByText('Unassigned3080')).toBeVisible();
    await expect(page.getByText('Not Started220')).toBeVisible();

    // data card filter
    await page.getByText('Not Started220').click();
    await expect(page.getByText('-20 of 220 items')).toBeVisible();
    await page.getByRole('button', { name: 'Clear all filters' }).click();
    // header filters (Assignee)
    await page.getByRole('cell', { name: 'Assignee' }).getByRole('button').click();
    await page.getByRole('textbox', { name: 'Search assignees...' }).fill('Dot Annotator');
    await page.locator('#dataset-filter-popper').getByText('DOT Annotator').click();
    await page.getByRole('button', { name: 'Apply (1)' }).click();
    await expect(page.getByText('-20 of 220 items')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear all filters' })).toBeEnabled();
    await page.getByRole('button', { name: 'Clear all filters' }).click();
    // header filters (Status)
    await page.getByRole('cell', { name: 'Status' }).getByRole('button').click();
    await page.getByRole('textbox', { name: 'Search statuses...' }).fill('Not Started');
    await page.locator('#dataset-filter-popper').getByText('Not Started').click();
    await page.getByRole('button', { name: 'Apply (1)' }).click();
    await expect(page.getByText('-20 of 220 items')).toBeVisible();
    await expect(page.getByText('Not Started220')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear all filters' })).toBeEnabled();
    await page.getByRole('button', { name: 'Clear all filters' }).click();

    // close the viewer
    await page.locator('.MuiIconButton-root.MuiIconButton-variantPlain.MuiIconButton-colorNeutral.MuiIconButton-sizeSm').first().click();
    await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
    await page.getByText(testDataset.run_name, { exact: true }).click();
    // details
    await expect(page.getByText('Unassigned3080')).toBeVisible();
    await expect(page.getByText('Not Started220')).toBeVisible();
  });

  test('should be able to delete selected data', async ({ page }) => {
    // Wait for table to load
    await page.waitForSelector('tbody tr');

    const deleteBtn = page.getByRole('button', { name: 'Delete' });
    await expect(deleteBtn).toBeDisabled();

    // Click the select-all checkbox in the table header
    await page.locator('thead tr th').first().getByRole('checkbox').click();
    await expect(deleteBtn).toBeEnabled();

    deleteBtn.click();

    await expect(page.getByRole('dialog', { name: 'Confirm Bulk Delete' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Delete 20 Questions' })).toBeVisible();
    await page.getByRole('button', { name: 'Delete 20 Questions' }).click();

    await expect(page.getByRole('dialog', { name: 'Confirm Bulk Delete' })).not.toBeVisible({ timeout: 10000 });
    
    // status cards
    await expect(page.getByText('Total3280')).toBeVisible();
    await expect(page.getByText('/ page1-20 of 3280 items')).toBeVisible();

    // close the viewer
    await page.locator('.MuiIconButton-root.MuiIconButton-variantPlain.MuiIconButton-colorNeutral.MuiIconButton-sizeSm').first().click();
    await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
    await page.getByText(testDataset.run_name, { exact: true }).click();
    // details
    await expect(page.getByText('Total3280')).toBeVisible();
    await expect(page.getByText('Unassigned3080')).toBeVisible();
    await expect(page.getByText('Not Started200')).toBeVisible();
  });

  test('should be able to cleanup data', async ({ page }) => {
    // clean up not started
    await page.getByRole('button', { name: 'Clean Up' }).click();
    await expect(page.getByRole('dialog', { name: 'Clean Up Wizard' })).toBeVisible();
    await page.locator('div').filter({ hasText: /^Not StartedNot yet begun$/ }).first().click();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText('Review Records (200 total)These records will be permanently deleted')).toBeVisible();
    await page.getByRole('button', { name: 'Clean Up' }).click();

    await expect(page.getByRole('dialog', { name: 'Clean Up Wizard' })).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    await expect(page.getByText('Total3100')).toBeVisible();
    await expect(page.getByText('Unassigned3100')).toBeVisible();
    await expect(page.getByText('Not Started0')).toBeVisible();

    // clean up unassigned
    await page.getByRole('button', { name: 'Clean Up' }).click();
    await expect(page.getByRole('dialog', { name: 'Clean Up Wizard' })).toBeVisible();
    await page.locator('div').filter({ hasText: /^UnassignedRecords with no assignee$/ }).first().first().click();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText('Review Records (3,100 total)These records will be permanently deleted')).toBeVisible();
    await page.getByRole('button', { name: 'Clean Up' }).click();

    await expect(page.getByRole('dialog', { name: 'Clean Up Wizard' })).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
  
    await expect(page.getByText('Total0')).toBeVisible();
    await expect(page.getByText('Unassigned0')).toBeVisible();
    await expect(page.getByText('Not Started0')).toBeVisible();
    await expect(page.getByText('-0 of 0 items')).toBeVisible();

    // close the viewer
    await page.locator('.MuiIconButton-root.MuiIconButton-variantPlain.MuiIconButton-colorNeutral.MuiIconButton-sizeSm').first().click();
    await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
    await page.getByText(testDataset.run_name, { exact: true }).click();
    // details
    await expect(page.getByText('Total0')).toBeVisible();
    await expect(page.getByText('Unassigned0')).toBeVisible();
    await expect(page.getByText('Not Started0')).toBeVisible();
  });
});

test.describe('Annotation Process', () => {
  const testDataset = {
    run_id: "test-dataset-" + Date.now(),
    run_name: "[Test] Dataset " + Date.now(),
    modality: "text"      
  };

  test.beforeAll(async ({ page }) => {
    // Login as admin user, upload a dataset, and start
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_admin');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();
    
    // Wait for successful login and navigate to projects
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');

    // upload a dataset
    await uploadNewDataset(page, testDataset);
    await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
    await page.getByText(testDataset.run_name, { exact: true }).click();

    // start annotation
    await expect(page.getByRole('button', { name: 'Start Annotation' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start Annotation' })).toBeEnabled();
    await page.getByRole('button', { name: 'Start Annotation' }).click();
    await expect(page.getByRole('dialog', { name: 'Confirm Start Annotation' })).toBeVisible();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.getByRole('dialog', { name: 'Confirm Start Annotation' })).not.toBeVisible();
  });

  test.beforeEach(async ({ page }) => {
    // Login as annotator user
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_annotator');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();
    
    // Wait for successful login and navigate to dataset
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await page.goto('/dataset');
    await page.waitForLoadState('networkidle');
  });

  test('should be able to annotate the selected data', async ({ page }) => {
    // search the dataset
    await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
    // open the dataset
    await page.getByText(testDataset.run_name, { exact: true }).dblclick();
    await expect(page).toHaveURL(/\/dataset-view\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    await page.waitForSelector('tbody tr');
    // Get the ID value from the first row's ID column
    const firstRowId = await page.locator('tbody tr').first().locator('td').nth(1).locator('a').textContent();
    console.log('First row ID:', firstRowId);
    await page.getByRole('textbox', { name: 'Search data...' }).fill(firstRowId ?? '');

    // open focus mode
    await page.locator('tbody tr').first().click();

    // update the data
    const newData = {
      question_improved: "Improve question",
      answer_improved: "Improve Answer",
      not_usable: true,
      status: "Annotation Complete"
    };
    await page.locator('div').filter({ hasText: /^Question ImprovedTitle 1Title 2Title 3Title 4Title 5Title 6$/ }).getByRole('textbox').fill(newData.question_improved);
    await page.locator('div').filter({ hasText: /^Answer ImprovedTitle 1Title 2Title 3Title 4Title 5Title 6$/ }).getByRole('textbox').fill(newData.answer_improved);
    if (newData.not_usable) {
      await page.getByRole('checkbox', { name: 'Not Usable' }).check();
    }
    await page.getByRole('combobox', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Annotation Complete' }).click();
    await page.getByRole('button', { name: 'Save' }).click();

    // verify dataset viewer
    await page.locator('.MuiModalClose-root').click();
    await expect(page.getByRole('cell', { name: 'Annotation Complete' })).toBeVisible();
    await expect(page.getByText('Not Started199')).toBeVisible();
    await expect(page.getByText('Annotation Complete1')).toBeVisible();

    // verify details
    await page.locator('.MuiIconButton-root.MuiIconButton-variantPlain.MuiIconButton-colorNeutral.MuiIconButton-sizeSm').first().click();
    // search the dataset
    await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await page.getByText(testDataset.run_name, { exact: true }).click();
    await expect(page.getByText('Not Started199')).toBeVisible();
    await expect(page.getByText('Annotation Complete1')).toBeVisible();
  });

  test('should be able to annotate paginated data', async ({ page }) => {
    // search the dataset
    await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
    // open the dataset
    await page.getByText(testDataset.run_name, { exact: true }).dblclick();
    await expect(page).toHaveURL(/\/dataset-view\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    await page.waitForSelector('tbody tr');

    // open focus mode
    await page.locator('tbody tr').first().click();

    // Loop through 5 items and annotate them
    const annotationX = 5;
    for (let i = 1; i <= annotationX; i++) {
      // update the data
      const newData = {
        question_improved: `Improve Question ${i}`,
        answer_improved: `Improve Answer ${i}`,
        not_usable: true,
        status: "Annotation Complete"
      };

      await page.locator('div').filter({ hasText: /^Question ImprovedTitle 1Title 2Title 3Title 4Title 5Title 6$/ }).getByRole('textbox').fill(newData.question_improved);
      await page.locator('div').filter({ hasText: /^Answer ImprovedTitle 1Title 2Title 3Title 4Title 5Title 6$/ }).getByRole('textbox').fill(newData.answer_improved);
      if (newData.not_usable) {
        await page.getByRole('checkbox', { name: 'Not Usable' }).check();
      }
      await page.getByRole('combobox', { name: 'Status' }).click();
      await page.getByRole('option', { name: 'Annotation Complete' }).click();
      await expect(page.getByText('Unsaved')).toBeVisible();
      await page.getByRole('button', { name: 'Next' }).click();
    }

    // verify dataset viewer
    await page.locator('.MuiModalClose-root').click();
    await expect(page.getByText(`Not Started${200 - annotationX}`)).toBeVisible();
    await expect(page.getByText(`Annotation Complete${annotationX}`)).toBeVisible();

    // Verify each annotated question is visible
    await page.getByText(`Annotation Complete${annotationX}`).click();
    for (let i = 1; i <= annotationX; i++) {
      await expect(page.getByRole('cell', { name: `Improve Question ${i}` })).toBeVisible();
      await expect(page.getByRole('cell', { name: `Improve Answer ${i}` })).toBeVisible();
    }

    // verify details
    await page.locator('.MuiIconButton-root.MuiIconButton-variantPlain.MuiIconButton-colorNeutral.MuiIconButton-sizeSm').first().click();
    // search the dataset
    await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await page.getByText(testDataset.run_name, { exact: true }).click();
    await expect(page.getByText(`Not Started${200 - annotationX}`)).toBeVisible();
    await expect(page.getByText(`Annotation Complete${annotationX}`)).toBeVisible();
  });

  test('should be able to keep annotated data if going to previous pages', async ({ page }) => {
    // search the dataset
    await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
    // open the dataset
    await page.getByText(testDataset.run_name, { exact: true }).dblclick();
    await expect(page).toHaveURL(/\/dataset-view\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    await page.waitForSelector('tbody tr');

    // open focus mode
    await page.locator('tbody tr').first().click();

    // Loop through items and annotate them
    const annotationX = 5;
    for (let i = 1; i <= annotationX; i++) {
      // update the data
      const newData = {
        question_improved: `Improve Question ${i}`,
        answer_improved: `Improve Answer ${i}`,
        not_usable: true,
        status: "Annotation Complete"
      };

      await page.locator('div').filter({ hasText: /^Question ImprovedTitle 1Title 2Title 3Title 4Title 5Title 6$/ }).getByRole('textbox').fill(newData.question_improved);
      await page.locator('div').filter({ hasText: /^Answer ImprovedTitle 1Title 2Title 3Title 4Title 5Title 6$/ }).getByRole('textbox').fill(newData.answer_improved);
      if (newData.not_usable) {
        await page.getByRole('checkbox', { name: 'Not Usable' }).check();
      }
      await page.getByRole('combobox', { name: 'Status' }).click();
      await page.getByRole('option', { name: 'Annotation Complete' }).click();
      await expect(page.getByText('Unsaved')).toBeVisible();
      await page.getByRole('button', { name: 'Next' }).click();
    }

    // Now navigate backwards to verify data is retained
    for (let i = annotationX; i > 1; i--) {
      await page.getByRole('button', { name: 'Previous' }).click();
      await expect(page.getByText('Saved')).toBeVisible();
      await expect(page.getByRole('textbox').filter({ hasText: 'Improve Question' })).toBeVisible();
      await expect(page.getByRole('textbox').filter({ hasText: 'Improve Answer' })).toBeVisible();
      await expect(page.getByRole('checkbox', { name: 'Not Usable' })).toBeChecked();
      await expect(page.getByRole('combobox', { name: 'Status' })).toHaveText('Annotation Complete');
    }

    // verify dataset viewer
    await page.locator('.MuiModalClose-root').click();
    await expect(page.getByText(`Not Started${200 - annotationX}`)).toBeVisible();
    await expect(page.getByText(`Annotation Complete${annotationX}`)).toBeVisible();

    // Verify each annotated question is visible
    await page.getByText(`Annotation Complete${annotationX}`).click();
    for (let i = 1; i <= annotationX; i++) {
      await expect(page.getByRole('cell', { name: `Improve question ${i}` })).toBeVisible();
      await expect(page.getByRole('cell', { name: `Improve Answer ${i}` })).toBeVisible();
    }
  });
});

test.describe('WIP - QA Process', () => {
  /* const testDataset = {
    run_id: "test-dataset-" + Date.now(),
    run_name: "[Test] Dataset " + Date.now(),
    modality: "text"      
  };

  test.beforeAll(async ({ page }) => {
    // Login as admin user, upload a dataset, and start
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_admin');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();
    
    // Wait for successful login and navigate to projects
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');

    // upload a dataset
    await uploadNewDataset(page, testDataset);
    await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
    await page.waitForTimeout(600);
    await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
    await page.getByText(testDataset.run_name, { exact: true }).click();

    // start annotation
    await expect(page.getByRole('button', { name: 'Start Annotation' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start Annotation' })).toBeEnabled();
    await page.getByRole('button', { name: 'Start Annotation' }).click();
    await expect(page.getByRole('dialog', { name: 'Confirm Start Annotation' })).toBeVisible();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.getByRole('dialog', { name: 'Confirm Start Annotation' })).not.toBeVisible();
  });

  test.beforeEach(async ({ page }) => {
    // Login as annotator user
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_annotator');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();
    
    // Wait for successful login and navigate to dataset
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await page.goto('/dataset');
    await page.waitForLoadState('networkidle');
  }); */

  test('WIP - should be able to QA', async ({ page }) => {
  });
});

test.describe('WIP - Role-Based Access', () => {
  test.describe('Admin (Admin, QA Lead, Ops Manager) Access', () => {
    test.beforeEach(async ({ page }) => {
      // Login as admin user
      await page.goto('/login');
      await page.getByRole('textbox', { name: 'Username' }).fill('dot_admin');
      await page.getByRole('textbox', { name: 'Password' }).fill('password');
      await page.getByRole('button', { name: 'Login' }).click();
      
      // Wait for successful login and navigate to projects
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
      await page.waitForLoadState('networkidle');
    });

    test('should not see Training Dataset menu', async ({ page }) => {
      await expect(page.getByRole('link', { name: 'Training Dataset' })).not.toBeVisible();

      await page.goto('/dataset');
      await expect(page.getByRole('heading', { name: 'Not Authorized' })).toBeVisible();
    });

    test('should see the Annotator & QA fields enabled in the Annotation Viewer', async ({ page }) => {
      // upload a dataset
      await page.goto('/projects');
      const testDataset = {
        run_id: "test-dataset-" + Date.now(),
        run_name: "[Test] Dataset " + Date.now(),
        modality: "text"      
      };
      await uploadNewDataset(page, testDataset);
      await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
      await page.waitForTimeout(600);
      await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
      // open the dataset
      await page.getByText(testDataset.run_name, { exact: true }).dblclick();
      await expect(page).toHaveURL(/\/dataset-view\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
      await page.waitForSelector('tbody tr');

      // open focus mode
      await page.locator('tbody tr').first().click();

      await expect(page.getByRole('checkbox', { name: 'Not Usable' })).toBeEnabled();
      await expect(page.getByRole('combobox', { name: 'Assignee' })).toBeEnabled();
      await expect(page.locator('div').filter({ hasText: /^QA FeedbackTitle 1Title 2Title 3Title 4Title 5Title 6$/ }).getByRole('textbox')).toBeEditable();
      await expect(page.getByRole('combobox', { name: 'QA Flag' })).toBeEditable();
    });

    test('should seel ALL statuses in the Annotation Viewer', async ({ page }) => {
      // upload a dataset
      await page.goto('/projects');
      const testDataset = {
        run_id: "test-dataset-" + Date.now(),
        run_name: "[Test] Dataset " + Date.now(),
        modality: "text"      
      };
      await uploadNewDataset(page, testDataset);
      await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
      await page.waitForTimeout(600);
      await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
      // open the dataset
      await page.getByText(testDataset.run_name, { exact: true }).dblclick();
      await expect(page).toHaveURL(/\/dataset-view\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
      await page.waitForSelector('tbody tr');

      // open focus mode
      await page.locator('tbody tr').first().click();

      await page.getByRole('combobox', { name: 'Status' }).click();
      const options = [
        'Not Started',
        'In Progress',
        'Annotation Complete',
        'Ready for QA',
        'Rework',
        'QA Approve',
      ];

      for (const option of options) {
        await expect(page.getByRole('option', { name: option })).toBeVisible();
      }
    });
  });

  test.describe('WIP - Annotator Access', () => {
    const testDataset = {
      run_id: "test-dataset-" + Date.now(),
      run_name: "[Test] Dataset " + Date.now(),
      modality: "text"      
    };

    test.beforeAll(async ({ page }) => {
      // Login as admin user, upload a dataset, and start
      await page.goto('/login');
      await page.getByRole('textbox', { name: 'Username' }).fill('dot_admin');
      await page.getByRole('textbox', { name: 'Password' }).fill('password');
      await page.getByRole('button', { name: 'Login' }).click();
      
      // Wait for successful login and navigate to projects
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
      await page.goto('/projects');
      await page.waitForLoadState('networkidle');

      await uploadNewDataset(page, testDataset);
      await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
      await page.waitForTimeout(600);
      await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
      await page.getByText(testDataset.run_name, { exact: true }).click();

      // start annotation
      await expect(page.getByRole('button', { name: 'Start Annotation' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start Annotation' })).toBeEnabled();
      await page.getByRole('button', { name: 'Start Annotation' }).click();
      await expect(page.getByRole('dialog', { name: 'Confirm Start Annotation' })).toBeVisible();
      await page.getByRole('button', { name: 'Start' }).click();
      await expect(page.getByRole('dialog', { name: 'Confirm Start Annotation' })).not.toBeVisible();
    });

    test.beforeEach(async ({ page }) => {
      // Login as annotator user
      await page.goto('/login');
      await page.getByRole('textbox', { name: 'Username' }).fill('dot_annotator');
      await page.getByRole('textbox', { name: 'Password' }).fill('password');
      await page.getByRole('button', { name: 'Login' }).click();
      
      // Wait for successful login and navigate to projects
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
      await page.waitForLoadState('networkidle');
    });

    test('should see Training Dataset menu', async ({ page }) => {
      await expect(page.getByRole('link', { name: 'Training Dataset' })).toBeVisible();
    });

    test('should be able to open the dataset viewer', async ({ page }) => {
      await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
      await page.waitForTimeout(600);
      await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
      
      await page.getByText(testDataset.run_name, { exact: true }).dblclick();
      
      // should redirect to dataset-view
      await expect(page).toHaveURL(/\/dataset-view\/.+/);
    });

    test('should see page elements on the Dataset Viewer', async ({ page }) => {
      await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
      await page.waitForTimeout(600);
      await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
      
      await page.getByText(testDataset.run_name, { exact: true }).dblclick();

      // should see the dataset details
      await expect(page.getByRole('heading', { name: testDataset.run_name })).toBeVisible();
      // template for this test data will always be the default for the modality
      await expect(page.getByText('Template: Text Basic')).toBeVisible();
      // close button
      await expect(page.locator('.MuiIconButton-root.MuiIconButton-variantPlain.MuiIconButton-colorNeutral.MuiIconButton-sizeSm').first()).toBeVisible();
      // stats, initial values to this test data will always be 200
      await expect(page.getByText('Total200')).toBeVisible();
      await expect(page.getByText('Not Started200')).toBeVisible();
      await expect(page.getByText('In Progress0')).toBeVisible();
      await expect(page.getByText('Annotation Complete0')).toBeVisible();
      await expect(page.getByText('Ready for QA0')).toBeVisible();
      await expect(page.getByText('QA Approve0')).toBeVisible();
      await expect(page.getByText('Rework0')).toBeVisible();

      // search bar, actions
      await expect(page.getByRole('textbox', { name: 'Search data...' })).toBeVisible();

      // table base columns, always the default for the test data
      await expect(page.getByRole('cell', { name: 'ID', exact: true })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Question', exact: true })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Answer', exact: true })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Domain' })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Task' })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Reason' })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Reviewer' })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Assignee' })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Status' })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Not Usable' })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'QA Feedback' })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'QA Flag' })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Question Improved' })).toBeVisible();
      await expect(page.getByRole('cell', { name: 'Answer Improved' })).toBeVisible();

      // page, defaults to page 1
      await expect(page.getByText('/ page1-20 of 200 items123456...10')).toBeVisible();
    });

    test('should be able to search data in the Dataset Viewer', async ({ page }) => {
      await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
      await page.waitForTimeout(600);
      await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();
      
      await page.getByText(testDataset.run_name, { exact: true }).dblclick();
      
      // Wait for navigation to dataset viewer
      await expect(page).toHaveURL(/\/dataset-view\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
      
      // Wait for the table to load
      await page.waitForSelector('tbody tr');
      
      // Get the ID value from the first row's ID column
      // The ID is rendered as a Link element in the first data cell after the checkbox
      const firstRowId = await page.locator('tbody tr').first().locator('td').nth(1).locator('a').textContent();
      console.log('First row ID:', firstRowId);
      
      // Get the value from the column next to ID (third td element)
      const firstRowQuestion = await page.locator('tbody tr').first().locator('td').nth(2).textContent();
      console.log('First row Question:', firstRowQuestion);

      // search by ID
      await page.getByRole('textbox', { name: 'Search data...' }).fill(firstRowId ?? '');
      // show page number to prove that search works properly
      await expect(page.getByText('/ page1-1 of 1 items1')).toBeVisible();

      // search by Question
      await page.getByRole('textbox', { name: 'Search data...' }).fill(firstRowQuestion?.replace(/\.\.\.$/,'') ?? '');
      // show page number to prove that search works properly
      await expect(page.getByText('/ page1-1 of 1 items1')).toBeVisible();

      // show enabled clear filter
      await expect(page.getByRole('button', { name: 'Clear all filters' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Clear all filters' })).toBeEnabled();
      
      // clear filter
      await page.getByRole('button', { name: 'Clear all filters' }).click();

      // should see all data
      await expect(page.getByText('/ page1-20 of 200 items123456...10')).toBeVisible();
    });

    test('should see assigned Datasets with limited permissions', async ({ page }) => {
      await page.getByRole('link', { name: 'Training Dataset' }).click();
      await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
      await page.waitForTimeout(600);

      // the dataset uploaded is shown
      await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();

      // check dataset card buttons - not visible
      await expect(page.getByRole('button', { name: 'Download Raw Data' })).not.toBeVisible();

      // check dataset details buttons - not visible
      await page.getByText(testDataset.run_name, { exact: true }).click();
      await expect(page.getByRole('button', { name: 'Edit Title' })).not.toBeVisible();
      await expect(page.getByRole('button', { name: 'Delete Dataset' })).not.toBeVisible();
      await expect(page.getByRole('button', { name: 'Start Annotation' })).not.toBeVisible();
      // more action buttons
      await expect(page.getByRole('button', { name: 'More actions' })).not.toBeVisible();

      // check tabs
      await expect(page.getByRole('tab', { name: 'Statistics' })).toBeVisible();
      await expect(page.getByRole('tab', { name: 'Annotators Progress' })).not.toBeVisible();
      await expect(page.getByRole('tab', { name: 'Packages' })).not.toBeVisible();

      // check statistics data
      await page.getByRole('tab', { name: 'Statistics' }).click();
      await expect(page.getByText('Total200')).toBeVisible();
      await expect(page.getByText('Unassigned3100')).not.toBeVisible();
      await expect(page.getByText('Not Started200')).toBeVisible();
      await expect(page.getByText('In Progress0')).toBeVisible();
      await expect(page.getByText('Ready for QA0')).toBeVisible();
      await expect(page.getByText('QA Approve0')).toBeVisible();
      await expect(page.getByText('Rework0')).toBeVisible();
    });

    test('should see the annotator fields enabled in the Dataset Viewer', async ({ page }) => {
      // @TODO
    });

    test('should see the QA fields disabled in the Dataset Viewer', async ({ page }) => {
      // @TODO
    });

    test('should only see annotator statuses in the Dataset Viewer', async ({ page }) => {
      // @TODO
    });
  });

  test.describe('QA Access', () => {
    test('should see the Annotator & QA fields enabled in the Dataset Viewer', async ({ page }) => {
      // @TODO
    });

    test('should only see QA statuses in the Dataset Viewer', async ({ page }) => {
      // @TODO
    });
  });
});
