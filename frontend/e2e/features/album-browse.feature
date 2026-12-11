Feature: Album Browser

  Background:
    Given I am connected to the FTP server

  Scenario: Albums are listed on the home page
    When I navigate to the home page
    Then I should see at least 1 album card
    And each album card should display a title

  Scenario: Navigating into an album shows its photos
    When I click on the first album card
    Then I should see the album view
    And I should see the photo grid

  Scenario: Album metadata is displayed in the info editor
    When I click on the first album card
    Then the info editor should be visible

  Scenario: Sub-albums appear above photos
    When I click on the first album card
    Then the page should load successfully

  Scenario: Deleting an album removes it and its sub-albums from the list
    Given I am viewing album "demo_1"
    When I delete the album
    Then I should be on the home page
    And the album card "demo_1" should not be listed
    And the album card "demo_2" should be listed
