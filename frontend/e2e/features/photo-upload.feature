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

  Scenario: Photos are uploaded as WebP by default
    When I upload a test image file
    And I start the upload
    Then the last upload should be the WebP file "test.webp"

  Scenario: Photos can be converted to JPEG
    When I upload a test image file
    And I set the photo format to "jpeg"
    And I start the upload
    Then the last upload should be the re-encoded JPEG file "test.jpg"

  Scenario: A photo can be uploaded without processing
    When I upload a test image file
    And I set the photo format to "none"
    And I start the upload
    Then the last upload should be the unprocessed JPEG file "test.jpg"
