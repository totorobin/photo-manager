Feature: Upload Queue Panel

  Background:
    Given I am connected to the FTP server

  Scenario: Queue panel is not shown when empty
    When I navigate to the home page
    Then the upload queue panel should not be visible

  Scenario: Queue panel collapses on click
    Given there is an active upload task
    When I click the queue panel header
    Then the queue body should be hidden

  Scenario: Completed tasks can be cleared
    Given there is a completed upload task
    When I click "Clear completed"
    Then the completed task should be removed from the queue
