Feature: Info.md Editor

  Background:
    Given I am connected to the FTP server
    And I am viewing album "demo_1"

  Scenario: Info editor is visible in album view
    Then the info editor should be visible

  Scenario: Editing a field shows the unsaved indicator
    When I clear and type "My Test Album" in the title field
    Then the unsaved changes indicator should be visible

  Scenario: Saving updates the original
    When I clear and type "Saved Album Title" in the title field
    And I click the save button
    Then the success message should appear
    And the unsaved changes indicator should be gone

  Scenario: Thumbnail picker opens on button click
    When I click the choose thumbnail button
    Then the thumbnail picker should be visible
