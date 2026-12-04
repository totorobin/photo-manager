Feature: Photo Upload

  Background:
    Given I am connected to the FTP server
    And I am on the upload page for album "demo_1"

  Scenario: Upload dropzone is visible
    Then I should see the upload dropzone

  Scenario: Upload page renders resize options
    When I upload a test image file
    Then the global resize options should be visible

  Scenario: Starting upload enqueues tasks
    When I upload a test image file
    And I start the upload
    Then the upload queue panel should appear
    And the queue should contain at least 1 task
