import { test, expect } from '@playwright/test';
import { uploadNewDataset } from '../tests/helpers/dataset.helper';

test.describe('Projects Management', () => {
  let testProjectName: string;

  test.beforeEach(async ({ page }) => {
    // Generate unique project name for this test run
    testProjectName = `Test Project ${Date.now()}`;
    
    // Login as admin user
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_admin');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();
    
    // Wait for successful login and navigate to projects
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');
  });

  test.describe('CREATE Operations', () => {
    test('should open create project modal', async ({ page }) => {
      // Click New button and then Create Project
      await page.getByRole('button', { name: 'New' }).click();
      await page.getByRole('menuitem', { name: 'Create Project' }).click();
      
      // Check modal is open
      await expect(page.getByRole('heading', { name: 'Create New Project' })).toBeVisible();
      await expect(page.getByLabel('Project Name')).toBeVisible();
      await expect(page.getByLabel('Description')).toBeVisible();
      await expect(page.getByLabel('Status')).toBeVisible();
      await expect(page.getByLabel('Start Date')).toBeVisible();
      await expect(page.getByLabel('End Date')).toBeVisible();
    });

    test('should create a new project successfully', async ({ page }) => {
      // Open create project modal
      await page.getByRole('button', { name: 'New' }).click();
      await page.getByRole('menuitem', { name: 'Create Project' }).click();
      
      // Fill in project details
      await page.getByLabel('Project Name').fill(testProjectName);
      await page.getByLabel('Description').fill('Test project description');
      await page.getByLabel('Status').click();
      await page.getByRole('option', { name: 'Active', exact: true }).click();
      
      // Create the project
      await page.getByRole('button', { name: 'Create' }).click();
      
      // Verify project was created
      await expect(page.getByText('Success', { exact: true })).toBeVisible();
      await expect(page.getByText('Project created successfully', { exact: true })).toBeVisible();
      await expect(page.getByText(testProjectName)).toBeVisible();
    });
  });

  test.describe('READ/RETRIEVE Operations', () => {
    test('should display projects page layout', async ({ page }) => {
      // Check for main search input
      await expect(page.getByPlaceholder('Search projects or datasets...')).toBeVisible();
      
      // Check for New button
      await expect(page.getByRole('button', { name: 'New' })).toBeVisible();
      
      // Check for left and right panels
      const panels = await page.locator('.MuiGrid-root').count();
      expect(panels).toBeGreaterThan(0);
    });

    test('should search for projects', async ({ page }) => {
      // First create a project to search for
      await page.getByRole('button', { name: 'New' }).click();
      await page.getByRole('menuitem', { name: 'Create Project' }).click();
      await page.getByLabel('Project Name').fill(testProjectName);
      await page.getByRole('button', { name: 'Create' }).click();
      await expect(page.getByText('Project created successfully', { exact: true })).toBeVisible();
      
      // Type in search box
      await page.getByPlaceholder('Search projects or datasets...').fill(testProjectName);
      
      // Wait for debounce
      await page.waitForTimeout(600);
      
      // Check that we found our project
      await expect(page.getByText(testProjectName, { exact: true })).toBeVisible();
      
      // Search for non-existent project
      await page.getByPlaceholder('Search projects or datasets...').clear();
      await page.getByPlaceholder('Search projects or datasets...').fill('NonExistentProject12345');
      await page.waitForTimeout(600);
      
      // Check for no results message
      await expect(page.getByText(/No projects match your search|No projects found/)).toBeVisible();
    });

    test('should select and display project details', async ({ page }) => {
      // Create a project
      await page.getByRole('button', { name: 'New' }).click();
      await page.getByRole('menuitem', { name: 'Create Project' }).click();
      await page.getByLabel('Project Name').fill(testProjectName);
      await page.getByRole('button', { name: 'Create' }).click();
      await expect(page.getByText('Project created successfully', { exact: true })).toBeVisible();
      
      // Click on the project card
      await page.getByText(testProjectName).click();
      
      // Check project details are displayed in right panel
      await expect(page.getByRole('heading', { name: testProjectName })).toBeVisible();
      await expect(page.getByText(/Created:/)).toBeVisible();
      await expect(page.getByText(/Created by:/)).toBeVisible();
      await expect(page.getByText(/Datasets:/)).toBeVisible();
    });

    test('should expand project to show datasets', async ({ page }) => {
      // Create a project
      await page.getByRole('button', { name: 'New' }).click();
      await page.getByRole('menuitem', { name: 'Create Project' }).click();
      await page.getByLabel('Project Name').fill(testProjectName);
      await page.getByRole('button', { name: 'Create' }).click();
      await expect(page.getByText('Project created successfully', { exact: true })).toBeVisible();
      
      // Click on the project to expand it
      await page.getByText(testProjectName).click();
      
      // If project has datasets, they should be visible after expansion
      // Note: New project won't have datasets, so we just check the expansion happened
      await expect(page.getByRole('paragraph').filter({ hasText: testProjectName })).toBeVisible();
    });

    test('should display dataset details when selected', async ({ page }) => {
      // upload new dataset
      const testDataset = {
        run_id: "test-dataset-" + Date.now(),
        run_name: "[Test] Dataset " + Date.now(),
        modality: "text"      
      };
      await uploadNewDataset(page, testDataset);

      //search dataset
      await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testDataset.run_name);
      const searchedDataset = page.getByText(testDataset.run_name, { exact: true });
      await searchedDataset.click();
      
      // check dataset details
      await expect(page.getByText(testDataset.run_name)).toBeVisible();
      await expect(page.getByText('Run ID:')).toBeVisible();
      await expect(page.getByRole('paragraph').filter({ hasText: 'Run ID: test-dataset-' }).locator('span')).toBeVisible();
      await expect(page.getByText('Status:')).toBeVisible();
      await expect(page.getByText('NOT STARTED').nth(1)).toBeVisible();

      // action buttons
      await expect(page.getByRole('button', { name: 'Edit Title' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Delete Dataset' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start Annotation' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'More actions' })).toBeVisible();
      await page.getByRole('button', { name: 'More actions' }).click();
      await expect(page.getByRole('menuitem', { name: 'Assign Annotators' })).toBeVisible();
      await expect(page.getByRole('menuitem', { name: 'Assign QA Reviewer' })).toBeVisible();
      await expect(page.getByRole('menuitem', { name: 'Package Data' })).toBeVisible();
      await expect(page.getByRole('menuitem', { name: 'Close Annotation' })).toBeVisible();

      // Tabs
      await expect(page.getByRole('tab', { name: 'Statistics' })).toBeVisible();
      await expect(page.getByRole('tab', { name: 'Annotators Progress' })).toBeVisible();
      await expect(page.getByRole('tab', { name: 'Packages' })).toBeVisible();
    });

    test('should navigate between tabs in dataset details', async ({ page }) => {
      // upload new dataset
      const testDataset = {
        run_id: "test-dataset-" + Date.now(),
        run_name: "[Test] Dataset " + Date.now(),
        modality: "text"      
      };
      await uploadNewDataset(page, testDataset);

      //search dataset
      await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testDataset.run_name);
      const searchedDataset = page.getByText(testDataset.run_name, { exact: true });
      await searchedDataset.click();

      // Check for tabs
      const statsTab = page.getByRole('tab', { name: 'Statistics' });
      const annotatorsTab = page.getByRole('tab', { name: 'Annotators Progress' });
      const packagesTab = page.getByRole('tab', { name: 'Packages' });
      await annotatorsTab.click();
      await packagesTab.click();

      await statsTab.click();
      // we always have fixed numbers here from the uploaded test dataset
      await expect(page.getByText('Total3300')).toBeVisible();
      await expect(page.getByText('Unassigned3100')).toBeVisible();
      await expect(page.getByText('Not Started200')).toBeVisible();
      await expect(page.getByText('In Progress0')).toBeVisible();
      await expect(page.getByText('Ready for QA0')).toBeVisible();
      await expect(page.getByText('QA Approve0')).toBeVisible();
      await expect(page.getByText('Rework0')).toBeVisible();
    });
  });

  test.describe('UPDATE Operations', () => {
    test.beforeEach(async ({ page }) => {
      // Create a project for update tests
      await page.getByRole('button', { name: 'New' }).click();
      await page.getByRole('menuitem', { name: 'Create Project' }).click();
      await page.getByLabel('Project Name').fill(testProjectName);
      await page.getByLabel('Description').fill('Test project description');
      await page.getByLabel('Status').click();
      await page.getByRole('option', { name: 'Active', exact: true }).click();
      await page.getByRole('button', { name: 'Create' }).click();
      await expect(page.getByText('Project created successfully', { exact: true })).toBeVisible();
    });

    test('should edit project name inline', async ({ page }) => {
      // Select the project
      await page.getByText(testProjectName).click();
      
      // Click edit button
      await page.getByRole('button', { name: 'Edit Project' }).click();
      
      // Modify project name
      const newName = `${testProjectName} - Modified`;
      const nameInput = page.getByRole('textbox').nth(1);
      await nameInput.clear();
      await nameInput.fill(newName);
      
      // Save changes
      await page.getByRole('button', { name: 'Save Changes' }).click();
      
      // Verify update
      await expect(page.getByText('Project updated successfully', { exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { name: newName })).toBeVisible();
      await page.getByPlaceholder('Search projects or datasets...').fill(newName);
      // Wait for debounce
      await page.waitForTimeout(600);
      // Check that we found our project
      await expect(page.locator('div').filter({ hasText: new RegExp(`^${newName}active0 datasets$`) }).nth(1)).toBeVisible();
    });

    test('should update project start and end dates', async ({ page }) => {
      // Select the project
      await page.getByText(testProjectName).click();
      
      // Click edit button
      await page.getByRole('button', { name: 'Edit Project' }).click();
      
      // Update start date
      const startDate = new Date();
      const startDateString = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}T${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`;
      
      const startDateInput = page.locator('div').filter({ hasText: /^Project Start Date:$/ }).getByRole('textbox');
      await startDateInput.clear();
      await startDateInput.fill(startDateString);
      
      // Update end date
      const endDate = new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);
      const endDateString = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}T${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;
      
      const endDateInput = page.locator('div').filter({ hasText: /^Project End Date:$/ }).getByRole('textbox');
      await endDateInput.clear();
      await endDateInput.fill(endDateString);
      
      // Save changes
      await page.getByRole('button', { name: 'Save Changes' }).click();
      
      // Verify update
      await expect(page.getByText('Project updated successfully', { exact: true })).toBeVisible();
      
      // Format as MMM DD, YYYY for display verification
      const formatDate = (date: Date) => {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
      };

      const expectedStartDate = formatDate(startDate);
      const expectedEndDate = formatDate(endDate);
      
      await expect(page.locator('div').filter({ hasText: new RegExp(`^Project Start Date:${expectedStartDate}$`) }).locator('rect')).toBeVisible();
      await expect(page.locator('div').filter({ hasText: new RegExp(`^Project End Date:${expectedEndDate}$`) }).locator('rect')).toBeVisible();
    });

    test('should update project status', async ({ page }) => {
      // Select the project
      await page.getByText(testProjectName).click();
      
      // Click edit button
      await page.getByRole('button', { name: 'Edit Project' }).click();
      
      // Update status to a random one
      const statuses = ['active', 'inactive', 'closed'];
      const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];

      await page.getByRole('combobox').click();
      await page.getByRole('option', { name: randomStatus.charAt(0).toUpperCase() + randomStatus.slice(1), exact: true }).click();
      
      // Save changes
      await page.getByRole('button', { name: 'Save Changes' }).click();
      
      // Verify update
      await expect(page.getByText('Project updated successfully', { exact: true })).toBeVisible();
      await expect(page.getByText(randomStatus).nth(1)).toBeVisible();
      await page.getByPlaceholder('Search projects or datasets...').fill(testProjectName);
      // Wait for debounce
      await page.waitForTimeout(600);
      // Check that we found our project
      await expect(page.locator('div').filter({ hasText: new RegExp(`^${testProjectName}${randomStatus}0 datasets$`) }).nth(1)).toBeVisible();
    });

    test('should cancel inline editing', async ({ page }) => {
      // Select the project
      await page.getByText(testProjectName).click();
      
      // Start editing
      await page.getByRole('button', { name: 'Edit Project' }).click();
      
      // Make changes
      const nameInput = page.getByRole('textbox').nth(1);
      await nameInput.clear();
      await nameInput.fill('Changed Name');
      
      // Cancel editing
      await page.getByRole('button', { name: 'Cancel' }).click();
      
      // Verify original name is still displayed
      await expect(page.getByRole('heading', { name: testProjectName })).toBeVisible();
    });
  });

  test.describe('DELETE Operations', () => {
    test.beforeEach(async ({ page }) => {
      // Create a project for delete tests
      await page.getByRole('button', { name: 'New' }).click();
      await page.getByRole('menuitem', { name: 'Create Project' }).click();
      await page.getByLabel('Project Name').fill(testProjectName);
      await page.getByRole('button', { name: 'Create' }).click();
      await expect(page.getByText('Project created successfully', { exact: true })).toBeVisible();
    });

    test('should delete a project (project only)', async ({ page }) => {
      console.log("Project: ", testProjectName);

      // Select the project
      await page.getByText(testProjectName).click();
      
      // Click delete button
      await page.getByRole('button', { name: 'Delete Project' }).click();
      
      // Confirm deletion in modal
      await expect(page.getByRole('heading', { name: 'Delete Project' })).toBeVisible();
      await page.getByRole('button', { name: 'Delete' }).click();
      
      // Verify deletion
      await expect(page.getByText('Project deleted successfully', { exact: true })).toBeVisible();
      await expect(page.getByText(testProjectName)).not.toBeVisible();
    });

    test('should force delete a project with datasets', async ({ page }) => {
      // create datasets and assign the datasets to the project
      const testDataset = {
        run_id: "test-dataset-" + Date.now(),
        run_name: "[Test] Dataset " + Date.now(),
        modality: "text"      
      };
      await uploadNewDataset(page, testDataset);

      console.log("Project: ", testProjectName);
      console.log("Dataset: ", testDataset.run_name);

      // Find the project card and click the add datasets button
      const projectCard = page.locator('[class*="MuiCard-root"]').filter({ hasText: testProjectName });
      await projectCard.locator('.MuiIconButton-root.MuiIconButton-variantSoft').first().click();
      // Check modal is open
      await expect(page.getByRole('heading', { name: 'Add Datasets to Test Project' })).toBeVisible();
      // Add dataset
      await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
      await expect(page.getByLabel('Add Datasets to Test Project').getByText('[Test] Dataset')).toBeVisible();
      await page.getByRole('checkbox').click();
      await expect(page.getByText('dataset selected')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Add 1 Dataset' })).toBeVisible();
      await page.getByRole('button', { name: 'Add 1 Dataset' }).click();
      await expect(page.getByRole('heading', { name: 'Add Datasets to Test Project' })).not.toBeVisible();
      
      // Select the project
      await page.getByPlaceholder('Search projects or datasets...').fill(testProjectName);
      await page.waitForTimeout(600);
      // Click delete button
      await page.getByRole('button', { name: 'Delete Project' }).click();
      
      // Check for force delete option in modal
      await expect(page.getByRole('heading', { name: 'Delete Project' })).toBeVisible();

      const forceDeleteCheckbox = page.getByRole('checkbox', { name: /force delete/i });
      await forceDeleteCheckbox.check();
      // Confirm deletion
      await page.getByRole('button', { name: 'Force Delete' }).click();
      
      // Verify deletion
      await expect(page.getByText('Project deleted successfully', { exact: true })).toBeVisible();
      // verify project deleted
      await page.getByPlaceholder('Search projects or datasets...').fill(testProjectName);
      await page.waitForTimeout(600);
      await expect(page.getByText(/No projects match your search|No projects found/)).toBeVisible();
      // verify dataset deleted
      await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
      await page.waitForTimeout(600);
      await expect(page.getByText(/No datasets match your search|No datasets found/)).toBeVisible();
    });
  });

  test.describe('Other Operations', () => {
    test('should open upload dataset modal', async ({ page }) => {
      // Click New button and then Upload Dataset
      await page.getByRole('button', { name: 'New' }).click();
      await page.getByRole('menuitem', { name: 'Upload Dataset' }).click();
      
      // Check modal is open
      await expect(page.getByRole('heading', { name: 'Upload Dataset' })).toBeVisible();
      await expect(page.getByLabel('Run ID')).toBeVisible();
      await expect(page.getByLabel('Run Name')).toBeVisible();
      await expect(page.getByLabel('Data Type')).toBeVisible();
      await expect(page.getByLabel('Modality')).toBeVisible();
    });

    test('should handle empty state when no projects/datasets exist', async ({ page }) => {
      // Search for non-existent project to trigger empty state
      await page.getByPlaceholder('Search projects or datasets...').fill('NonExistentProjectDataset12345');
      await page.waitForTimeout(600); // Wait for debounce
      
      // Check for empty state message
      await expect(page.getByText(/No projects match your search|No projects found/)).toBeVisible();
      await expect(page.getByText(/No datasets match your search|No datasets found/)).toBeVisible();
    });
  });
});

test.describe('Datasets Management', () => {
  let testProjectName: string;
  let testDataset: any;

  test.beforeEach(async ({ page }) => {
    // Login as admin user
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_admin');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();
    
    // Wait for successful login and navigate to projects
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await page.goto('/projects');
    await page.waitForLoadState('networkidle');

    // upload new dataset
    testDataset = {
      run_id: "test-dataset-" + Date.now(),
      run_name: "[Test] Dataset " + Date.now(),
      modality: "text"      
    };
    await uploadNewDataset(page, testDataset);

    // Generate unique project name for this test run
    testProjectName = `Test Project ${Date.now()}`;
  });

  test('should upload a dataset successfully', async ({ page }) => {
    // verify the dataset has been uploaded
    await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testDataset.run_name);
    await expect(page.getByText(testDataset.run_name)).toBeVisible();
  });

  test('should see correct dataset details', async ({ page }) => {
    // search
    await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testDataset.run_name);
    await page.getByText(testDataset.run_name).click();

    // card details
    await expect(page.getByText(testDataset.run_name)).toBeVisible();
    await expect(page.getByText(testDataset.run_id)).toBeVisible();
    await expect(page.locator('div').filter({ hasText: new RegExp(`^${testDataset.run_id}NOT STARTED$`) }).locator('span').nth(2)).toBeVisible();

    // right panel details
    await expect(page.getByRole('paragraph').filter({ hasText: new RegExp(`^${testDataset.run_name.replace(/[[\]]/g, '\\$&')}$`) })).toBeVisible();
    await expect(page.getByRole('paragraph').filter({ hasText: 'Run ID: test-dataset-' }).locator('svg')).toBeVisible();
    await expect(page.getByRole('paragraph').filter({ hasText: 'Annotation Template: -' }).locator('svg')).toBeVisible();
    await expect(page.getByRole('paragraph').filter({ hasText: 'Annotation Start: -' }).locator('svg')).toBeVisible();
    await expect(page.getByRole('paragraph').filter({ hasText: 'Annotation End: -' }).locator('svg')).toBeVisible();
    await expect(page.getByRole('paragraph').filter({ hasText: 'Status: NOT STARTED' }).locator('svg')).toBeVisible();

    // check tabs
    const statsTab = page.getByRole('tab', { name: 'Statistics' });
    const progressTab = page.getByRole('tab', { name: 'Annotators Progress' });
    const packageTab = page.getByRole('tab', { name: 'Packages' });
    await expect(statsTab).toBeVisible();
    await expect(progressTab).toBeVisible();
    await expect(packageTab).toBeVisible();

    // stats (based on test data)
    statsTab.click()
    await expect(page.getByText('Total3300')).toBeVisible();
    await expect(page.getByText('Unassigned3100')).toBeVisible();
    await expect(page.getByText('Not Started200')).toBeVisible();
    await expect(page.getByText('In Progress0')).toBeVisible();
    await expect(page.getByText('Annotation Complete0')).toBeVisible();
    await expect(page.getByText('Ready for QA0')).toBeVisible();
    await expect(page.getByText('QA Approve0')).toBeVisible();
    await expect(page.getByText('Rework0')).toBeVisible();

    // progress (based on test data)
    progressTab.click();
    // Annotator column
    await expect(page.getByRole('cell', { name: 'DOT Annotator' })).toBeVisible();
    // Total Assigned column
    await expect(page.getByRole('cell', { name: '200' }).first()).toBeVisible();
    // Not Started column
    await expect(page.getByRole('cell', { name: '200' }).nth(1)).toBeVisible();

    // packages (no packaged data yet)
    packageTab.click();
    await expect(page.getByText('No packages found for this batch.', { exact: true })).toBeVisible();
  });

  test('should download raw dataset successfully', async ({ page }) => {
    // search
    await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testDataset.run_name);
    await page.getByText(testDataset.run_name).click();

    // download raw data
    await page.getByRole('button', { name: 'Download Raw Data' }).first().click();

    await expect(page.getByRole('button', { name: 'Download Raw Data' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download Raw Data' }).first()).toBeEnabled();
  });

  test('should edit a dataset name successfully', async ({ page }) => {
    // search
    await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testDataset.run_name);
    await page.getByText(testDataset.run_name).click();

    // edit
    await page.getByRole('button', { name: 'Edit Title' }).click();

    const newName = `${testDataset.run_name} - Modified`;
    await page.getByRole('textbox').nth(1).fill(newName);
    await page.getByRole('button', { name: 'Save' }).click();
    
    // should update successfully
    await expect(page.getByText('Dataset has been updated successfully', { exact: true })).toBeVisible();
    // search
    await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(newName);
    await expect(page.locator('div').filter({ hasText: new RegExp(`^${newName.replace(/[[\]]/g, '\\$&')}${testDataset.run_id}NOT STARTED$`) }).nth(2)).toBeVisible();
  });

  test('should delete a dataset successfully', async ({ page }) => {
    // verify the dataset has been added to the project
    await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testDataset.run_name);
    await page.getByText(testDataset.run_name).click();

    await page.getByRole('button', { name: 'Delete Dataset' }).click();
    await expect(page.getByRole('heading', { name: 'Delete Dataset' })).toBeVisible();
    await page.getByRole('button', { name: 'Delete Dataset' }).click();
    await expect(page.getByText('Delete Successful', { exact: true })).toBeVisible();
    await expect(page.getByText(/No projects match your search/)).toBeVisible();
    await expect(page.getByText(/No datasets match your search/)).toBeVisible();
  });

  test('should add dataset to project successfully', async ({ page }) => {
    // Create a project first
    await page.getByRole('button', { name: 'New' }).click();
    await page.getByRole('menuitem', { name: 'Create Project' }).click();
    await page.getByLabel('Project Name').fill(testProjectName);
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('Success', { exact: true })).toBeVisible();
    await expect(page.getByText('Project created successfully', { exact: true })).toBeVisible();
    
    // Find the project card and click the add datasets button
    const projectCard = page.locator('[class*="MuiCard-root"]').filter({ hasText: testProjectName });
    await projectCard.locator('.MuiIconButton-root.MuiIconButton-variantSoft').first().click();
    
    // Check modal is open
    await expect(page.getByRole('heading', { name: 'Add Datasets to Test Project' })).toBeVisible();
    
    // Add dataset
    await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
    await expect(page.getByLabel('Add Datasets to Test Project').getByText('[Test] Dataset')).toBeVisible();
    await page.getByRole('checkbox').click();
    await expect(page.getByText('dataset selected')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add 1 Dataset' })).toBeVisible();
    await page.getByRole('button', { name: 'Add 1 Dataset' }).click();
    await expect(page.getByRole('heading', { name: 'Add Datasets to Test Project' })).not.toBeVisible();

    // verify the dataset has been added to the project
    await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testProjectName);
    await expect(page.locator('div').filter({ hasText: new RegExp(`^${testProjectName}active1 dataset$`) }).nth(1)).toBeVisible();
  
    // expand the project
    await page.locator('div').filter({ hasText: new RegExp(`^${testProjectName}active1 dataset$`) }).nth(1).click();
    await expect(page.getByText(testDataset.run_name)).toBeVisible();
  });

  test('should remove dataset from project successfully', async ({ page }) => {
    // Create a project first
    await page.getByRole('button', { name: 'New' }).click();
    await page.getByRole('menuitem', { name: 'Create Project' }).click();
    await page.getByLabel('Project Name').fill(testProjectName);
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('Success', { exact: true })).toBeVisible();
    await expect(page.getByText('Project created successfully', { exact: true })).toBeVisible();
    
    // Find the project card and click the add datasets button
    const projectCard = page.locator('[class*="MuiCard-root"]').filter({ hasText: testProjectName });
    await projectCard.locator('.MuiIconButton-root.MuiIconButton-variantSoft').first().click();
    
    // Check modal is open
    await expect(page.getByRole('heading', { name: 'Add Datasets to Test Project' })).toBeVisible();
    
    // Add dataset
    await page.getByRole('textbox', { name: 'Search datasets...' }).fill(testDataset.run_name);
    await expect(page.getByLabel('Add Datasets to Test Project').getByText('[Test] Dataset')).toBeVisible();
    await page.getByRole('checkbox').click();
    await expect(page.getByText('dataset selected')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add 1 Dataset' })).toBeVisible();
    await page.getByRole('button', { name: 'Add 1 Dataset' }).click();
    await expect(page.getByRole('heading', { name: 'Add Datasets to Test Project' })).not.toBeVisible();

    // verify the dataset has been added to the project
    await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testProjectName);
    await expect(page.locator('div').filter({ hasText: new RegExp(`^${testProjectName}active1 dataset$`) }).nth(1)).toBeVisible();
  
    // expand the project
    await page.locator('div').filter({ hasText: new RegExp(`^${testProjectName}active1 dataset$`) }).nth(1).click();
    await expect(page.getByText(testDataset.run_name)).toBeVisible();

    // remove dataset
    await page.getByRole('button', { name: 'Remove from the project' }).click();
    await expect(page.getByText('Success', { exact: true })).toBeVisible();
    await expect(page.getByText('Dataset removed from project successfully', { exact: true })).toBeVisible();
    await expect(page.getByText(`${testProjectName}active0 datasets`)).toBeVisible();
  });

  test.describe('Annotation Configuration', () => {
    test.beforeEach(async ({ page }) => {
      await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testDataset.run_name);
      const datasetCard = page.getByText(testDataset.run_name);
      await expect(datasetCard).toBeVisible();
      await datasetCard.click();
    });

    test('should start annotation for a dataset successfully', async ({ page }) => {
      // should show start button
      const button = page.getByRole('button', { name: 'Start Annotation' });
      await expect(button).toBeVisible();
      await button.click();

      // should show confirmation dialog
      await expect(page.getByRole('dialog', { name: 'Confirm Start Annotation' })).toBeVisible();
      
      // verify fields
      await expect(page.getByLabel('Confirm Start Annotation').getByText('Annotation Template:')).toBeVisible();
      await expect(page.getByText('Annotation Start Date: *')).toBeVisible();
      await expect(page.getByText('Annotation End Date: *')).toBeVisible();
      // fixed data for the test dataset
      await expect(page.getByRole('cell', { name: 'DOT Annotator' })).toBeVisible();
      await expect(page.getByRole('cell', { name: '200' })).toBeVisible();
      await page.getByRole('button', { name: 'Start' }).click();

      // verify post start annotation
      await expect(page.getByText('The dataset is ready for annotation.', { exact: true })).toBeVisible();
      // card details
      await expect(page.getByText('IN PROGRESS').first()).toBeVisible();
      // right panel details
      await expect(page.getByRole('button', { name: 'Stop Annotation' })).toBeVisible();
      await expect(page.getByRole('paragraph').filter({ hasText: 'Status: IN PROGRESS' }).locator('svg')).toBeVisible();
    });

    test('should stop annotation for a dataset successfully', async ({ page }) => {
      // Start Annotation
      await page.getByRole('button', { name: 'Start Annotation' }).click();
      await page.getByRole('button', { name: 'Start' }).click();

      // should show stop button
      const button = page.getByRole('button', { name: 'Stop Annotation' });
      await expect(button).toBeVisible();
      await button.click();

      // should show confirmation dialog
      await expect(page.getByRole('heading', { name: 'Stop Annotation Confirmation' })).toBeVisible();
      await expect(page.getByText(`"${testDataset.run_name}"`, { exact: true })).toBeVisible();

      // should show stop button in dialog
      await expect(button).toBeVisible();
      await button.click()

      // verify post stop annotation
      await expect(page.getByText('The annotation process has been stopped for this dataset.', { exact: true })).toBeVisible();
      // card details
      await expect(page.getByText('ANNOTATION ENDED').first()).toBeVisible();
      // right panel details
      await expect(page.getByRole('button', { name: 'Re-open Annotation' })).toBeVisible();
      await expect(page.getByRole('paragraph').filter({ hasText: 'Status: ANNOTATION ENDED' }).locator('svg')).toBeVisible();
    });

    test('should re-open annotation for a dataset successfully', async ({ page }) => {
      // Start Annotation
      await page.getByRole('button', { name: 'Start Annotation' }).click();
      await page.getByRole('button', { name: 'Start' }).click();
      // Stop Annotation
      await page.getByRole('button', { name: 'Stop Annotation' }).click()
      await expect(page.getByRole('heading', { name: 'Stop Annotation Confirmation' })).toBeVisible();
      await page.getByRole('button', { name: 'Stop Annotation' }).click()

      // Re-open
      await expect(page.getByRole('button', { name: 'Re-open Annotation' })).toBeVisible();
      await page.getByRole('button', { name: 'Re-open Annotation' }).click();

      // should show confirmation dialog
      await expect(page.getByRole('dialog', { name: 'Confirm Re-open Annotation' })).toBeVisible();
      await page.getByRole('button', { name: 'Re-open' }).click();

      // verify post re-open annotation
      await expect(page.getByText('The dataset is ready for annotation.', { exact: true })).toBeVisible();
      // card details
      await expect(page.getByText('IN PROGRESS').first()).toBeVisible();
      // right panel details
      await expect(page.getByRole('button', { name: 'Stop Annotation' })).toBeVisible();
      await expect(page.getByRole('paragraph').filter({ hasText: 'Status: IN PROGRESS' }).locator('svg')).toBeVisible();
    });
  });

  test.describe('More Actions', () => {
    test.beforeEach(async ({ page }) => {
      await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testDataset.run_name);
      const datasetCard = page.getByText(testDataset.run_name);
      await expect(datasetCard).toBeVisible();
      await datasetCard.click();

      const moreOptionsBtn = page.getByRole('button', { name: 'More actions' });
      await expect(moreOptionsBtn).toBeVisible();
      await expect(moreOptionsBtn).toBeEnabled();
      await moreOptionsBtn.click();
    });

    test('should auto-assign annotators for a dataset successfully', async ({ page }) => {
      // create user
      const newUser = {
        username: "test_annotator_" + Date.now(),
        name: "Test Annotator " + Date.now(),
        email: "test_annotator_" + Date.now() + "@test.com",
        role: "Annotator",
        password: "password"
      };
      await page.goto('/user-management');
      await page.locator('.MuiIconButton-root.MuiIconButton-variantSoft').first().click();
      await expect(page.getByRole('dialog', { name: 'Add New User' })).toBeVisible();
      await page.getByRole('textbox', { name: 'Username' }).fill(newUser.username);
      await page.getByRole('textbox', { name: 'Full Name' }).fill(newUser.name);
      await page.getByRole('textbox', { name: 'Email' }).fill(newUser.email);
      await page.getByRole('combobox', { name: 'Roles'}).click();
      await page.getByRole('option', { name: newUser.role }).click();
      await page.getByRole('textbox', { name: 'Password' }).fill(newUser.password);
      await page.getByRole('button', { name: 'Create User' }).click();

      // go back to projects
      await page.goto('/projects');
      await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testDataset.run_name);
      const datasetCard = page.getByText(testDataset.run_name);
      await expect(datasetCard).toBeVisible();
      await datasetCard.click();

      await page.getByRole('button', { name: 'More actions' }).click();
      await page.getByRole('menuitem', { name: 'Assign Annotators' }).click();
      await expect(page.getByText('Assign AnnotatorsThis modal')).toBeVisible();

      // assign 10 data
      await page.getByRole('button', { name: 'Open' }).click();
      await page.getByRole('option', { name: newUser.name }).click();
      await page.getByRole('spinbutton').fill('10');
      await page.getByRole('button', { name: 'Assign' }).click();

      // post assign verification
      await expect(page.getByText('The annotators have been assigned successfully.', { exact: true })).toBeVisible();
      // stats
      await expect(page.getByText('Unassigned3090')).toBeVisible();
      await expect(page.getByText('Not Started210')).toBeVisible();
      // annotators progress
      await page.getByRole('tab', { name: 'Annotators Progress' }).click();
      await expect(page.getByRole('cell', { name: newUser.name })).toBeVisible();
      await expect(page.getByRole('cell', { name: '10' }).first()).toBeVisible();
      await expect(page.getByRole('cell', { name: '10' }).nth(1)).toBeVisible();
    });

    test('should assign QA for a dataset successfully', async ({ page }) => {
      await page.getByRole('button', { name: 'More actions' }).click();
      // update some data to Annotation Complete
      await page.locator('span').filter({ hasText: '[Test] Dataset' }).dblclick();
      // should redirect to dataset-view
      await expect(page).toHaveURL(/\/dataset-view\/.+/);
      await page.waitForTimeout(600);
      // select all data on first page
      await page.locator('thead tr th').first().getByRole('checkbox').click();
      // update to Annotation Complete
      await page.getByRole('button', { name: 'Update' }).click();
      await expect(page.getByRole('dialog', { name: 'Bulk Update' })).toBeVisible();
      await page.getByText('Select status (optional)').click();
      await page.getByRole('option', { name: 'Annotation Complete' }).click();
      await page.getByRole('button', { name: 'Update' }).click();
      // close
      await page.locator('.MuiIconButton-root.MuiIconButton-variantPlain.MuiIconButton-colorNeutral.MuiIconButton-sizeSm').first().click();

      // go back to projects
      await page.goto('/projects');
      await page.getByRole('textbox', { name: 'Search projects or datasets...' }).fill(testDataset.run_name);
      const datasetCard = page.getByText(testDataset.run_name);
      await expect(datasetCard).toBeVisible();
      await datasetCard.click();

      await page.getByRole('button', { name: 'More actions' }).click();
      await page.getByRole('menuitem', { name: 'Assign QA Reviewer' }).click();
      await expect(page.getByText('Assign QA ReviewerSelect the')).toBeVisible();
      
      // set the percentage to 50% in the slider, 10 questions
      await page.getByRole('slider').fill('50');
      await page.getByRole('button', { name: 'Assign' }).click();

      // verify post assign
      await expect(page.getByText('QA reviewer has been assigned successfully.', { exact: true })).toBeVisible();
      await expect(page.locator('div').filter({ hasText: /^Ready for QA10\*Unassigned: 10$/ }).getByRole('heading')).toBeVisible();
      // verify form dataset vieer
      await page.locator('span').filter({ hasText: '[Test] Dataset' }).dblclick();
      await page.getByRole('cell', { name: 'Reviewer' }).getByRole('button').click();
      await page.locator('div').filter({ hasText: /^DOT Admin$/ }).first().click();
      await page.getByRole('button', { name: 'Apply (1)' }).click();
      await expect(page.getByText('/ page1-10 of 10 items1')).toBeVisible();
    });

    test('should package data for a dataset successfully', async ({ page }) => {
      await page.getByRole('menuitem', { name: 'Package Data' }).click();

      // 1. package QA approved ONLY
      await expect(page.getByRole('heading', { name: 'Data Packaging' })).toBeVisible();
      await page.getByRole('button', { name: 'Package', exact: true }).click();

      // post package verification
      await expect(page.getByRole('heading', { name: 'Data Packaging' })).not.toBeVisible();
      await expect(page.getByText('Package created', { exact: true })).toBeVisible();
      // check packages list
      await page.getByRole('tab', { name: 'Packages' }).click();
      await expect(page.getByText('No packages found for this batch.', { exact: true })).not.toBeVisible();
      // download
      await page.getByRole('button', { name: 'Download', exact: true }).click();
      await expect(page.getByText('Download successful', { exact: true })).toBeVisible();

      // 2. package ALL
      await page.getByRole('button', { name: 'More actions' }).click();
      await page.getByRole('menuitem', { name: 'Package Data' }).click();
      await expect(page.getByRole('heading', { name: 'Data Packaging' })).toBeVisible();
      await page.locator('div').filter({ hasText: /^Package all data \(ignore QA approval filter\)$/ }).getByRole('checkbox').check();
      await page.getByRole('button', { name: 'Package', exact: true }).click();

      // post package verification
      await expect(page.getByRole('heading', { name: 'Data Packaging' })).not.toBeVisible();
      await expect(page.getByText('Package created', { exact: true })).toBeVisible();
      // check packages list
      await page.getByRole('tab', { name: 'Packages' }).click();
      await expect(page.getByText('No packages found for this batch.', { exact: true })).not.toBeVisible();
      // download
      await page.getByRole('button', { name: 'Download', exact: true }).click();
      await expect(page.getByText('Download successful', { exact: true })).toBeVisible();
    });

    test('should delete package of a dataset successfully', async ({ page }) => {
      await page.getByRole('menuitem', { name: 'Package Data' }).click();
      
      // 1. package QA approved ONLY
      await expect(page.getByRole('heading', { name: 'Data Packaging' })).toBeVisible();
      await page.getByRole('button', { name: 'Package', exact: true }).click();

      // post package verification
      await expect(page.getByRole('heading', { name: 'Data Packaging' })).not.toBeVisible();
      await expect(page.getByText('Package created', { exact: true })).toBeVisible();
      // check packages list
      await page.getByRole('tab', { name: 'Packages' }).click();
      await expect(page.getByText('No packages found for this batch.', { exact: true })).not.toBeVisible();
      // delete
      await page.getByRole('button', { name: 'Delete', exact: true }).click();
      await expect(page.getByRole('alertdialog', { name: 'Delete Confirmation' })).toBeVisible();
      await page.getByRole('button', { name: 'Delete' }).click();
      await expect(page.getByText('No packages found for this batch.', { exact: true })).toBeVisible();
    });

    test('should close annotation for a dataset successfully', async ({ page }) => {
      await page.getByRole('menuitem', { name: 'Close Annotation' }).click();
      await expect(page.getByRole('alertdialog', { name: 'Close Annotation Confirmation' })).toBeVisible();
      await page.getByRole('button', { name: 'Close Annotation' }).click();
      // post close verification
      await expect(page.getByText('The annotation has been closed successfully.', { exact: true })).toBeVisible();
      // card details
      await expect(page.getByText('CLOSED').first()).toBeVisible();
      // right panel details
      await expect(page.getByRole('button', { name: 'Start Annotation' })).not.toBeVisible();
      await expect(page.getByRole('button', { name: 'Stop Annotation' })).not.toBeVisible();
      await expect(page.getByRole('button', { name: 'Re-open Annotation' })).not.toBeVisible();
      await expect(page.getByRole('paragraph').filter({ hasText: 'Status: CLOSED' }).locator('svg')).toBeVisible();
    });
  });
});

test.describe('Role-Based Access', () => {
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

    test('should see Projects menu', async ({ page }) => {
      await expect(page.getByRole('link', { name: 'Projects' })).toBeVisible();
    });

    test('should see New action menu in Projects page', async ({ page }) => {
      await page.goto('/projects');
      await page.waitForLoadState('networkidle');

      const newButton = page.getByRole('button', { name: 'New' });
      await expect(newButton).toBeVisible();
      
      // should see 2 actions buttons
      await newButton.click();
      await expect(page.getByRole('menuitem', { name: 'Create Project' })).toBeVisible();
      await expect(page.getByRole('menuitem', { name: 'Create Project' })).toBeEnabled();
      await expect(page.getByRole('menuitem', { name: 'Upload Dataset' })).toBeVisible();
      await expect(page.getByRole('menuitem', { name: 'Upload Dataset' })).toBeEnabled();
    });

    test('should see CTA buttons for Project card and details', async ({ page }) => {
      await page.goto('/projects');
      await page.waitForLoadState('networkidle');

      // Create a project
      const testProjectName = `Test Project ${Date.now()}`;
      await page.getByRole('button', { name: 'New' }).click();
      await page.getByRole('menuitem', { name: 'Create Project' }).click();
      await page.getByLabel('Project Name').fill(testProjectName);
      await page.getByRole('button', { name: 'Create' }).click();
      await expect(page.getByText('Project created successfully', { exact: true })).toBeVisible();
      await page.getByPlaceholder('Search projects or datasets...').fill(testProjectName);
      await page.waitForTimeout(600);
      await expect(page.getByText(testProjectName, { exact: true })).toBeVisible();
      
      // check project card buttons
      await expect(page.getByRole('button', { name: 'Add Datasets' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Add Datasets' })).toBeEnabled();

      // Click on the project card to see the details
      await page.locator('div').filter({ hasText: new RegExp(`^${testProjectName}active0 datasets$`) }).nth(1).click();

      // Check detail buttons
      await expect(page.getByRole('button', { name: 'Edit Project' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Edit Project' })).toBeEnabled();
      await expect(page.getByRole('button', { name: 'Delete Project' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Delete Project' })).toBeEnabled();

      // check buttons on edit mode
      await page.getByRole('button', { name: 'Edit Project' }).click();
      await expect(page.getByRole('button', { name: 'Save Changes' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Save Changes' })).toBeEnabled();
      await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    });

    test('should see CTA buttons and tabs for Dataset card and details', async ({ page }) => {
      await page.goto('/projects');
      await page.waitForLoadState('networkidle');

      // upload new dataset
      const testDataset = {
        run_id: "test-dataset-" + Date.now(),
        run_name: "[Test] Dataset " + Date.now(),
        modality: "text"      
      };
      await uploadNewDataset(page, testDataset);
      await page.getByPlaceholder('Search projects or datasets...').fill(testDataset.run_name);
      await page.waitForTimeout(600);
      await expect(page.getByText(testDataset.run_name, { exact: true })).toBeVisible();

      // check dataset card buttons
      await expect(page.getByRole('button', { name: 'Download Raw Data' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Download Raw Data' })).toBeEnabled();

      // click the card - find the dataset card by run_name
      await page.getByText(testDataset.run_name, { exact: true }).click();

      // check dataset details buttons
      await expect(page.getByRole('button', { name: 'Edit Title' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Edit Title' })).toBeEnabled();
      await expect(page.getByRole('button', { name: 'Delete Dataset' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Delete Dataset' })).toBeEnabled();
      // by default this button shows for newly uploaded dataset
      await expect(page.getByRole('button', { name: 'Start Annotation' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start Annotation' })).toBeEnabled();
      // more action buttons
      await expect(page.getByRole('button', { name: 'More actions' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'More actions' })).toBeEnabled();
      await page.getByRole('button', { name: 'More actions' }).click();
      await expect (page.getByRole('menuitem', { name: 'Assign Annotators' })).toBeVisible();
      await expect (page.getByRole('menuitem', { name: 'Assign QA Reviewer' })).toBeVisible();
      await expect (page.getByRole('menuitem', { name: 'Package Data' })).toBeVisible();
      await expect (page.getByRole('menuitem', { name: 'Close Annotation' })).toBeVisible();

      // check tabs
      await expect(page.getByRole('tab', { name: 'Statistics' })).toBeVisible();
      await expect(page.getByRole('tab', { name: 'Annotators Progress' })).toBeVisible();
      await expect(page.getByRole('tab', { name: 'Packages' })).toBeVisible();
    });
  });

  test.describe('Annotator Access', () => {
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

    test('should not see Projects menu', async ({ page }) => {
      await expect(page.getByRole('link', { name: 'Projects' })).not.toBeVisible();

      await page.goto('/projects');
      await expect(page.getByRole('heading', { name: 'Not Authorized' })).toBeVisible();
    });
  });

  test.describe('QA Access', () => {
    // @TODO
  });
});
